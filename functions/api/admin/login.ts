import type { EnvBindings } from '../../../src/server/adminQueries';
import {
  buildAdminSessionCookie,
  checkRateLimit,
  generateRandomTokenHex,
  hashSessionToken,
  noStoreHeaders,
  validateOrigin,
  verifyPbkdf2Password,
} from '../../../src/server/security';

const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours

export const onRequestPost: PagesFunction<EnvBindings> = async ({ request, env }) => {
  if (!validateOrigin(request, env.ALLOWED_ORIGINS)) {
    return new Response(JSON.stringify({ error: 'Forbidden origin' }), {
      status: 403,
      headers: noStoreHeaders(),
    });
  }

  if (!env.ADMIN_PASSWORD_HASH) {
    return new Response(
      JSON.stringify({ error: 'Administrator credentials are not configured on the server.' }),
      { status: 503, headers: noStoreHeaders() },
    );
  }

  const ipBucket = request.headers.get('CF-Connecting-IP') ?? 'local';
  const rl = await checkRateLimit(env.DB, `admin_login:${ipBucket}`, 6, 15 * 60 * 1000);
  if (!rl.allowed) {
    return new Response(
      JSON.stringify({ error: 'Too many login attempts. Please wait and try again.' }),
      {
        status: 429,
        headers: noStoreHeaders({ 'Retry-After': String(rl.retryAfterSec) }),
      },
    );
  }

  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request' }), {
      status: 400,
      headers: noStoreHeaders(),
    });
  }

  const password = typeof body.password === 'string' ? body.password : '';
  const valid = await verifyPbkdf2Password(password, env.ADMIN_PASSWORD_HASH);
  if (!valid) {
    return new Response(JSON.stringify({ error: 'Authentication failed' }), {
      status: 401,
      headers: noStoreHeaders(),
    });
  }

  // Rotate / mint fresh cryptographically random session token keyed with ADMIN_SESSION_SECRET
  const rawToken = generateRandomTokenHex(32);
  const tokenHash = await hashSessionToken(rawToken, env.ADMIN_SESSION_SECRET);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_SECONDS * 1000;

  await env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(now).run();
  await env.DB.prepare(
    'INSERT INTO admin_sessions (token_hash, created_at, expires_at, revoked) VALUES (?, ?, ?, 0)',
  )
    .bind(tokenHash, now, expiresAt)
    .run();

  const isHttps = new URL(request.url).protocol === 'https:';
  return new Response(JSON.stringify({ authenticated: true, expiresAt }), {
    status: 200,
    headers: noStoreHeaders({
      'Set-Cookie': buildAdminSessionCookie(rawToken, SESSION_TTL_SECONDS, isHttps),
    }),
  });
};
