import type { EnvBindings } from '../../../src/server/adminQueries';
import { checkRateLimit, noStoreHeaders, validateOrigin } from '../../../src/server/security';
import { toIstDateString } from '../../../src/server/timeIst';
import { validateAnalyticsEvent } from '../../../src/server/validation';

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

  const parsed = validateAnalyticsEvent(body);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ error: parsed.error }), {
      status: 400,
      headers: noStoreHeaders(),
    });
  }

  const ev = parsed.data;
  try {
    const rl = await checkRateLimit(env.DB, `ev:${ev.visitorId}`, 120, 60_000);
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: noStoreHeaders({ 'Retry-After': String(rl.retryAfterSec) }),
      });
    }

  const now = Date.now();
  const dateIst = toIstDateString(now);

  // Deduplicate by event_id
  const insertRes = await env.DB.prepare(
    `INSERT OR IGNORE INTO analytics_events
     (event_id, visitor_id, session_id, event_name, path, tool, mode, browser_category, capability_tier, error_code, created_at, date_ist)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      ev.eventId,
      ev.visitorId,
      ev.sessionId,
      ev.eventName,
      ev.path ?? null,
      ev.tool ?? null,
      ev.mode ?? null,
      ev.browserCategory ?? 'Other',
      ev.capabilityTier ?? 'reference-only',
      ev.errorCode ?? null,
      now,
      dateIst,
    )
    .run();

  if (insertRes.meta.changes === 0) {
    return new Response(JSON.stringify({ ok: true, deduplicated: true }), {
      status: 200,
      headers: noStoreHeaders(),
    });
  }

  // Upsert visitor
  await env.DB.prepare(
    `INSERT INTO anonymous_visitors
     (visitor_id, first_seen_at, last_seen_at, first_seen_ist, last_seen_ist, visit_count, browser_category, capability_tier)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)
     ON CONFLICT(visitor_id) DO UPDATE SET
       last_seen_at = excluded.last_seen_at,
       last_seen_ist = excluded.last_seen_ist,
       visit_count = anonymous_visitors.visit_count + ?`,
  )
    .bind(
      ev.visitorId,
      now,
      now,
      dateIst,
      dateIst,
      ev.browserCategory ?? 'Other',
      ev.capabilityTier ?? 'reference-only',
      ev.eventName === 'session_started' ? 1 : 0,
    )
    .run();

  // Upsert session
  await env.DB.prepare(
    `INSERT INTO sessions
     (session_id, visitor_id, started_at, last_heartbeat_at, ended_at, duration_ms, date_ist, browser_category, capability_tier, device_form_factor, is_standalone_pwa)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(session_id) DO UPDATE SET
       last_heartbeat_at = excluded.last_heartbeat_at,
       ended_at = COALESCE(excluded.ended_at, sessions.ended_at),
       duration_ms = MAX(sessions.duration_ms, excluded.duration_ms)`,
  )
    .bind(
      ev.sessionId,
      ev.visitorId,
      now,
      now,
      ev.eventName === 'session_ended' ? now : null,
      ev.durationMs ?? 0,
      dateIst,
      ev.browserCategory ?? 'Other',
      ev.capabilityTier ?? 'reference-only',
      ev.deviceFormFactor ?? 'mobile',
      ev.isStandalonePwa ? 1 : 0,
    )
    .run();

  // Update daily aggregates
  await env.DB.prepare(
    `INSERT INTO daily_statistics
     (date_ist, page_views, sessions_count, camera_started, measurements_started, measurements_completed, measurements_failed, pwa_installs, app_errors)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date_ist) DO UPDATE SET
       page_views = daily_statistics.page_views + excluded.page_views,
       sessions_count = daily_statistics.sessions_count + excluded.sessions_count,
       camera_started = daily_statistics.camera_started + excluded.camera_started,
       measurements_started = daily_statistics.measurements_started + excluded.measurements_started,
       measurements_completed = daily_statistics.measurements_completed + excluded.measurements_completed,
       measurements_failed = daily_statistics.measurements_failed + excluded.measurements_failed,
       pwa_installs = daily_statistics.pwa_installs + excluded.pwa_installs,
       app_errors = daily_statistics.app_errors + excluded.app_errors`,
  )
    .bind(
      dateIst,
      ev.eventName === 'page_view' ? 1 : 0,
      ev.eventName === 'session_started' ? 1 : 0,
      ev.eventName === 'camera_started' || ev.eventName === 'ar_session_started' ? 1 : 0,
      ev.eventName === 'measurement_started' ? 1 : 0,
      ev.eventName === 'measurement_completed' ? 1 : 0,
      ev.eventName === 'measurement_failed' ? 1 : 0,
      ev.eventName === 'pwa_installed' ? 1 : 0,
      ev.eventName === 'application_error' ? 1 : 0,
    )
    .run();

  // Update tool statistics if tool is specified
  if (
    ev.tool &&
    (ev.eventName === 'tool_opened' ||
      ev.eventName === 'measurement_completed' ||
      ev.eventName === 'measurement_failed')
  ) {
    await env.DB.prepare(
      `INSERT INTO tool_statistics (date_ist, tool, opens, completions, failures)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(date_ist, tool) DO UPDATE SET
         opens = tool_statistics.opens + excluded.opens,
         completions = tool_statistics.completions + excluded.completions,
         failures = tool_statistics.failures + excluded.failures`,
    )
      .bind(
        dateIst,
        ev.tool,
        ev.eventName === 'tool_opened' ? 1 : 0,
        ev.eventName === 'measurement_completed' ? 1 : 0,
        ev.eventName === 'measurement_failed' ? 1 : 0,
      )
      .run();
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 202,
    headers: noStoreHeaders(),
  });
  } catch {
    return new Response(JSON.stringify({ ok: false, degraded: true }), {
      status: 202,
      headers: noStoreHeaders(),
    });
  }
};
