const ADMIN_COOKIE_NAME = 'dx_admin_session';

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error('Invalid hex string');
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Verifies a password against a stored PBKDF2-SHA256 hash formatted as:
 * `pbkdf2_sha256$<iterations>$<salt_hex>$<hash_hex>`
 */
export async function verifyPbkdf2Password(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (!password || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;

  const iterations = Number(parts[1]);
  const saltHex = parts[2]!;
  const expectedHex = parts[3]!;
  if (!Number.isInteger(iterations) || iterations < 50_000 || iterations > 1_000_000) {
    return false;
  }

  try {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: encoder.encode(saltHex),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    const actual = new Uint8Array(derivedBits);
    const expected = hexToBytes(expectedHex);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(digest));
}

export async function hashSessionToken(rawToken: string, sessionSecret?: string): Promise<string> {
  return sha256Hex(`${sessionSecret ?? ''}:${rawToken}`);
}

export function generateRandomTokenHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function getAdminTokenFromRequest(request: Request): string | null {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[ADMIN_COOKIE_NAME];
  return token && /^[0-9a-f]{40,128}$/i.test(token) ? token : null;
}

export function buildAdminSessionCookie(
  token: string,
  maxAgeSeconds: number,
  isHttps: boolean,
): string {
  const attrs = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export function buildClearAdminCookie(isHttps: boolean): string {
  const attrs = [
    `${ADMIN_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
  ];
  if (isHttps) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export function validateOrigin(request: Request, allowedOriginsCsv?: string): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // Same-origin fetch or curl without Origin header
  const reqOrigin = new URL(request.url).origin;
  if (origin === reqOrigin) return true;
  if (!allowedOriginsCsv) return false;
  const allowed = allowedOriginsCsv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.includes(origin);
}

export function noStoreHeaders(extra?: Record<string, string>): Headers {
  const h = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    ...extra,
  });
  return h;
}

/**
 * D1-backed sliding window rate limiter.
 */
export async function checkRateLimit(
  db: D1Database,
  bucketKey: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now(),
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const row = await db
    .prepare('SELECT window_start, count FROM rate_limits WHERE bucket_key = ?')
    .bind(bucketKey)
    .first<{ window_start: number; count: number }>();

  if (!row || nowMs - row.window_start >= windowMs) {
    await db
      .prepare(
        'INSERT INTO rate_limits (bucket_key, window_start, count) VALUES (?, ?, 1) ON CONFLICT(bucket_key) DO UPDATE SET window_start = ?, count = 1',
      )
      .bind(bucketKey, nowMs, nowMs)
      .run();
    return { allowed: true, retryAfterSec: 0 };
  }

  if (row.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((row.window_start + windowMs - nowMs) / 1000));
    return { allowed: false, retryAfterSec };
  }

  await db
    .prepare('UPDATE rate_limits SET count = count + 1 WHERE bucket_key = ?')
    .bind(bucketKey)
    .run();

  return { allowed: true, retryAfterSec: 0 };
}
