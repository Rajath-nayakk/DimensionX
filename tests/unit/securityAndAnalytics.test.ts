import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildAdminSessionCookie,
  buildClearAdminCookie,
  parseCookies,
  sha256Hex,
  verifyPbkdf2Password,
} from '../../src/server/security';
import { resolveIstDateRange, toIstDateString } from '../../src/server/timeIst';
import { validateAnalyticsEvent, validateHeartbeatPayload } from '../../src/server/validation';
import { onRequestGet as getAdminOverview } from '../../functions/api/admin/overview';
import { onRequestGet as getAdminSession } from '../../functions/api/admin/session';
import { onRequestPost as postLogin } from '../../functions/api/admin/login';

function makePbkdf2Hash(password: string, iterations = 100_000): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256').toString('hex');
  return `pbkdf2_sha256$${iterations}$${salt}$${derived}`;
}

function createMockD1() {
  const emptyFirst = async () => null;
  const emptyAll = async () => ({ results: [] });
  return {
    prepare: () => ({
      bind: () => ({
        first: emptyFirst,
        all: emptyAll,
        run: async () => ({ meta: { changes: 1 } }),
      }),
      first: emptyFirst,
      all: emptyAll,
      run: async () => ({ meta: { changes: 1 } }),
    }),
  } as unknown as D1Database;
}

describe('security, IST timezone, and analytics validation', () => {
  it('verifies PBKDF2-SHA256 passwords safely and rejects mismatches', async () => {
    const hash = makePbkdf2Hash('CorrectHorseBatteryStaple!');
    expect(await verifyPbkdf2Password('CorrectHorseBatteryStaple!', hash)).toBe(true);
    expect(await verifyPbkdf2Password('WrongPassword!', hash)).toBe(false);
    expect(await verifyPbkdf2Password('anything', 'invalid_format')).toBe(false);
    expect(await sha256Hex('abc')).toHaveLength(64);
  });

  it('builds HttpOnly SameSite=Strict session cookies and parses them cleanly', () => {
    const cookie = buildAdminSessionCookie('a'.repeat(64), 3600, true);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Secure');

    const cleared = buildClearAdminCookie(true);
    expect(cleared).toContain('Max-Age=0');

    const parsed = parseCookies('foo=bar; bad=%E0%A4%A; dx_admin_session=deadbeef');
    expect(parsed.dx_admin_session).toBe('deadbeef');
    expect(parsed.bad).toBe('%E0%A4%A');
  });

  it('converts timestamps into Asia/Kolkata (IST) dates accurately', () => {
    // 2026-12-03 19:00:00 UTC -> 2026-12-04 00:30:00 IST
    const utcMs = Date.UTC(2026, 11, 3, 19, 0, 0);
    expect(toIstDateString(utcMs)).toBe('2026-12-04');

    const range = resolveIstDateRange('today', null, null, utcMs);
    expect(range.startIst).toBe('2026-12-04');
    expect(range.endIst).toBe('2026-12-04');

    // Invalid custom date strings and impossible calendar dates must fall back safely to 30d
    const badFormat = resolveIstDateRange('custom', 'not-a-date', '2026-12-04', utcMs);
    expect(badFormat.endIst).toBe('2026-12-04');
    expect(badFormat.startIst).not.toBe('not-a-date');

    const impossibleDate = resolveIstDateRange('custom', '2026-02-30', '2026-03-01', utcMs);
    expect(impossibleDate.startIst).not.toBe('2026-02-30');
  });

  it('validates analytics events and rejects sensitive PII fields', () => {
    const valid = validateAnalyticsEvent({
      eventId: 'evt-12345678',
      visitorId: 'vis-12345678',
      sessionId: 'ses-12345678',
      eventName: 'measurement_completed',
      tool: 'ar-ruler',
      mode: 'standard-ar',
      browserCategory: 'Chrome',
    });
    expect(valid.ok).toBe(true);

    const piiAttempt = validateAnalyticsEvent({
      eventId: 'evt-12345678',
      visitorId: 'vis-12345678',
      sessionId: 'ses-12345678',
      eventName: 'page_view',
      email: 'user@example.com',
    });
    expect(piiAttempt.ok).toBe(false);

    const badEvent = validateAnalyticsEvent({
      eventId: 'evt-12345678',
      visitorId: 'vis-12345678',
      sessionId: 'ses-12345678',
      eventName: 'arbitrary_sql_injection',
    });
    expect(badEvent.ok).toBe(false);

    expect(
      validateHeartbeatPayload({
        visitorId: 'vis-12345678',
        sessionId: 'ses-12345678',
        durationMs: 12000,
      }).ok,
    ).toBe(true);
  });

  it('blocks unauthenticated requests to admin endpoints with 401 and no-store headers', async () => {
    const env = { DB: createMockD1(), ADMIN_PASSWORD_HASH: makePbkdf2Hash('VeryStrongPass123!') };
    const reqOverview = new Request('https://dimensionx.pages.dev/api/admin/overview');
    const resOverview = await getAdminOverview({ request: reqOverview, env } as unknown as Parameters<
      typeof getAdminOverview
    >[0]);
    expect(resOverview.status).toBe(401);
    expect(resOverview.headers.get('Cache-Control')).toContain('no-store');

    const reqSession = new Request('https://dimensionx.pages.dev/api/admin/session');
    const resSession = await getAdminSession({ request: reqSession, env } as unknown as Parameters<
      typeof getAdminSession
    >[0]);
    expect(resSession.status).toBe(401);

    const badLoginReq = new Request('https://dimensionx.pages.dev/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'WrongPassword' }),
    });
    const badLoginRes = await postLogin({ request: badLoginReq, env } as unknown as Parameters<
      typeof postLogin
    >[0]);
    expect(badLoginRes.status).toBe(401);

    const okLoginReq = new Request('https://dimensionx.pages.dev/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'VeryStrongPass123!' }),
    });
    const okLoginRes = await postLogin({ request: okLoginReq, env } as unknown as Parameters<
      typeof postLogin
    >[0]);
    expect(okLoginRes.status).toBe(200);
    expect(okLoginRes.headers.get('Set-Cookie')).toContain('dx_admin_session=');
    expect(okLoginRes.headers.get('Set-Cookie')).toContain('HttpOnly');
  });
});
