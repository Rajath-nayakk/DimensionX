import type { EnvBindings } from '../../../src/server/adminQueries';
import { checkRateLimit, noStoreHeaders, validateOrigin } from '../../../src/server/security';
import { toIstDateString } from '../../../src/server/timeIst';
import { validateHeartbeatPayload } from '../../../src/server/validation';

export const onRequestPost: PagesFunction<EnvBindings> = async ({ request, env }) => {
  if (!validateOrigin(request, env.ALLOWED_ORIGINS)) {
    return new Response(JSON.stringify({ error: 'Forbidden origin' }), {
      status: 403,
      headers: noStoreHeaders(),
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Malformed JSON' }), {
      status: 400,
      headers: noStoreHeaders(),
    });
  }

  const parsed = validateHeartbeatPayload(body);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ error: parsed.error }), {
      status: 400,
      headers: noStoreHeaders(),
    });
  }

  try {
    const rl = await checkRateLimit(env.DB, `hb:${parsed.visitorId}`, 10, 60_000);
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: noStoreHeaders({ 'Retry-After': String(rl.retryAfterSec) }),
      });
    }

  const now = Date.now();
  const dateIst = toIstDateString(now);

  await env.DB.prepare(
    `INSERT OR IGNORE INTO anonymous_visitors
     (visitor_id, first_seen_at, last_seen_at, first_seen_ist, last_seen_ist, visit_count)
     VALUES (?, ?, ?, ?, ?, 1)`,
  )
    .bind(parsed.visitorId, now, now, dateIst, dateIst)
    .run();

  await env.DB.prepare(
    `INSERT INTO sessions (session_id, visitor_id, started_at, last_heartbeat_at, duration_ms, date_ist)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(session_id) DO UPDATE SET
       last_heartbeat_at = excluded.last_heartbeat_at,
       duration_ms = MAX(sessions.duration_ms, excluded.duration_ms)`,
  )
    .bind(parsed.sessionId, parsed.visitorId, now, now, parsed.durationMs, dateIst)
    .run();

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: noStoreHeaders(),
  });
  } catch {
    return new Response(JSON.stringify({ ok: false, degraded: true }), {
      status: 202,
      headers: noStoreHeaders(),
    });
  }
};
