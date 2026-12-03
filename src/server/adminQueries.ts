import type {
  AdminAnalyticsBundle,
  AdminOverviewStats,
  DistributionItem,
  TimeSeriesPoint,
} from '../types/analytics';
import { getAdminTokenFromRequest, hashSessionToken } from './security';
import { resolveIstDateRange, toIstDateString } from './timeIst';
import type { DateRangePreset } from '../types/analytics';

export interface EnvBindings {
  DB: D1Database;
  ADMIN_PASSWORD_HASH?: string;
  ADMIN_SESSION_SECRET?: string;
  ALLOWED_ORIGINS?: string;
}

export async function verifyAdminRequest(
  request: Request,
  env: EnvBindings,
): Promise<{ authorized: boolean }> {
  const token = getAdminTokenFromRequest(request);
  if (!token || !env.DB) return { authorized: false };
  const tokenHash = await hashSessionToken(token, env.ADMIN_SESSION_SECRET);
  const now = Date.now();
  const row = await env.DB.prepare(
    'SELECT token_hash FROM admin_sessions WHERE token_hash = ? AND revoked = 0 AND expires_at > ?',
  )
    .bind(tokenHash, now)
    .first<{ token_hash: string }>();
  return { authorized: Boolean(row) };
}

function toDistribution(
  rows: Array<{ label: string | null; count: number }>,
): DistributionItem[] {
  const total = rows.reduce((s, r) => s + Number(r.count || 0), 0);
  if (total === 0) return [];
  return rows.map((r) => ({
    label: r.label || 'Unknown',
    count: Number(r.count || 0),
    percentage: Number(((Number(r.count || 0) / total) * 100).toFixed(1)),
  }));
}

export async function queryAdminAnalyticsBundle(
  db: D1Database,
  preset: DateRangePreset,
  customStart?: string | null,
  customEnd?: string | null,
  nowMs: number = Date.now(),
): Promise<AdminAnalyticsBundle> {
  const range = resolveIstDateRange(preset, customStart, customEnd, nowMs);
  const todayIst = toIstDateString(nowMs);
  const yesterdayIst = toIstDateString(nowMs - 86_400_000);
  const weekStartIst = toIstDateString(nowMs - 6 * 86_400_000);
  const monthStartIst = toIstDateString(nowMs - 29 * 86_400_000);
  const fiveMinutesAgoMs = nowMs - 5 * 60 * 1000;

  const dailyAgg = await db
    .prepare(
      `SELECT
        COALESCE(SUM(page_views), 0) AS total_visits,
        COALESCE(SUM(sessions_count), 0) AS total_sessions,
        COALESCE(SUM(camera_started), 0) AS camera_started,
        COALESCE(SUM(measurements_started), 0) AS measurements_started,
        COALESCE(SUM(measurements_completed), 0) AS measurements_completed,
        COALESCE(SUM(measurements_failed), 0) AS measurements_failed,
        COALESCE(SUM(pwa_installs), 0) AS pwa_installs,
        COALESCE(SUM(app_errors), 0) AS app_errors
      FROM daily_statistics
      WHERE date_ist >= ? AND date_ist <= ?`,
    )
    .bind(range.startIst, range.endIst)
    .first<Record<string, number>>();

  const uniqueInRangeRow = await db
    .prepare(
      `SELECT COUNT(DISTINCT visitor_id) AS cnt
       FROM sessions
       WHERE date_ist >= ? AND date_ist <= ?`,
    )
    .bind(range.startIst, range.endIst)
    .first<{ cnt: number }>();

  const todayRow = await db
    .prepare('SELECT COUNT(DISTINCT visitor_id) AS cnt FROM sessions WHERE date_ist = ?')
    .bind(todayIst)
    .first<{ cnt: number }>();

  const yesterdayRow = await db
    .prepare('SELECT COUNT(DISTINCT visitor_id) AS cnt FROM sessions WHERE date_ist = ?')
    .bind(yesterdayIst)
    .first<{ cnt: number }>();

  const wauRow = await db
    .prepare('SELECT COUNT(DISTINCT visitor_id) AS cnt FROM sessions WHERE date_ist >= ? AND date_ist <= ?')
    .bind(weekStartIst, todayIst)
    .first<{ cnt: number }>();

  const mauRow = await db
    .prepare('SELECT COUNT(DISTINCT visitor_id) AS cnt FROM sessions WHERE date_ist >= ? AND date_ist <= ?')
    .bind(monthStartIst, todayIst)
    .first<{ cnt: number }>();

  const activeNowRow = await db
    .prepare('SELECT COUNT(DISTINCT visitor_id) AS cnt FROM sessions WHERE last_heartbeat_at >= ?')
    .bind(fiveMinutesAgoMs)
    .first<{ cnt: number }>();

  const newReturningRow = await db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN first_seen_ist >= ? AND first_seen_ist <= ? THEN 1 ELSE 0 END), 0) AS new_v,
        COALESCE(SUM(CASE WHEN first_seen_ist < ? AND last_seen_ist >= ? AND last_seen_ist <= ? THEN 1 ELSE 0 END), 0) AS ret_v
       FROM anonymous_visitors`,
    )
    .bind(range.startIst, range.endIst, range.startIst, range.startIst, range.endIst)
    .first<{ new_v: number; ret_v: number }>();

  const avgDurRow = await db
    .prepare(
      `SELECT COALESCE(AVG(duration_ms), 0) AS avg_ms
       FROM sessions
       WHERE date_ist >= ? AND date_ist <= ? AND duration_ms > 0`,
    )
    .bind(range.startIst, range.endIst)
    .first<{ avg_ms: number }>();

  const capRows = await db
    .prepare(
      `SELECT capability_tier AS label, COUNT(*) AS count
       FROM sessions
       WHERE date_ist >= ? AND date_ist <= ?
       GROUP BY capability_tier
       ORDER BY count DESC`,
    )
    .bind(range.startIst, range.endIst)
    .all<{ label: string | null; count: number }>();

  const browserRows = await db
    .prepare(
      `SELECT browser_category AS label, COUNT(*) AS count
       FROM sessions
       WHERE date_ist >= ? AND date_ist <= ?
       GROUP BY browser_category
       ORDER BY count DESC`,
    )
    .bind(range.startIst, range.endIst)
    .all<{ label: string | null; count: number }>();

  const toolRows = await db
    .prepare(
      `SELECT tool AS label, SUM(opens) AS count
       FROM tool_statistics
       WHERE date_ist >= ? AND date_ist <= ?
       GROUP BY tool
       ORDER BY count DESC`,
    )
    .bind(range.startIst, range.endIst)
    .all<{ label: string | null; count: number }>();

  const refUsageRow = await db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN mode = 'reference' THEN 1 ELSE 0 END), 0) AS ref_count
       FROM analytics_events
       WHERE date_ist >= ? AND date_ist <= ? AND event_name IN ('measurement_started', 'measurement_completed')`,
    )
    .bind(range.startIst, range.endIst)
    .first<{ total: number; ref_count: number }>();

  const tsRows = await db
    .prepare(
      `SELECT
        d.date_ist,
        d.page_views,
        d.sessions_count,
        d.measurements_completed,
        d.measurements_failed,
        (SELECT COUNT(DISTINCT s.visitor_id) FROM sessions s WHERE s.date_ist = d.date_ist) AS unique_browsers
       FROM daily_statistics d
       WHERE d.date_ist >= ? AND d.date_ist <= ?
       ORDER BY d.date_ist ASC`,
    )
    .bind(range.startIst, range.endIst)
    .all<{
      date_ist: string;
      page_views: number;
      sessions_count: number;
      measurements_completed: number;
      measurements_failed: number;
      unique_browsers: number;
    }>();

  const totalSessions = Number(dailyAgg?.total_sessions ?? 0);
  const attempted = Number(dailyAgg?.measurements_started ?? 0);
  const completed = Number(dailyAgg?.measurements_completed ?? 0);
  const failed = Number(dailyAgg?.measurements_failed ?? 0);

  const capabilities = toDistribution(capRows.results ?? []);
  const advCount = capabilities.find((c) => c.label === 'advanced-ar')?.count ?? 0;
  const totalCapCount = capabilities.reduce((s, c) => s + c.count, 0);

  const overview: AdminOverviewStats = {
    totalWebsiteVisits: Number(dailyAgg?.total_visits ?? 0),
    estimatedUniqueBrowsers: Number(uniqueInRangeRow?.cnt ?? 0),
    totalSessions,
    todayUsers: Number(todayRow?.cnt ?? 0),
    yesterdayUsers: Number(yesterdayRow?.cnt ?? 0),
    dailyActiveBrowsers: Number(todayRow?.cnt ?? 0),
    weeklyActiveBrowsers: Number(wauRow?.cnt ?? 0),
    monthlyActiveBrowsers: Number(mauRow?.cnt ?? 0),
    recentlyActiveBrowsers: Number(activeNowRow?.cnt ?? 0),
    newVisitors: Number(newReturningRow?.new_v ?? 0),
    returningVisitors: Number(newReturningRow?.ret_v ?? 0),
    cameraSessionsStarted: Number(dailyAgg?.camera_started ?? 0),
    measurementsAttempted: attempted,
    measurementsCompleted: completed,
    measurementsFailed: failed,
    measurementCompletionRate:
      attempted > 0 ? Number(((completed / attempted) * 100).toFixed(1)) : 0,
    advancedArSupportRate:
      totalCapCount > 0 ? Number(((advCount / totalCapCount) * 100).toFixed(1)) : 0,
    referenceModeUsageRate:
      (refUsageRow?.total ?? 0) > 0
        ? Number((((refUsageRow?.ref_count ?? 0) / refUsageRow!.total) * 100).toFixed(1))
        : 0,
    pwaInstallCount: Number(dailyAgg?.pwa_installs ?? 0),
    averageSessionDurationSeconds: Math.round(Number(avgDurRow?.avg_ms ?? 0) / 1000),
    applicationErrors: Number(dailyAgg?.app_errors ?? 0),
    rangeStartIst: range.startIst,
    rangeEndIst: range.endIst,
  };

  const timeseries: TimeSeriesPoint[] = (tsRows.results ?? []).map((r) => ({
    dateIst: r.date_ist,
    visits: Number(r.page_views ?? 0),
    uniqueBrowsers: Number(r.unique_browsers ?? 0),
    sessions: Number(r.sessions_count ?? 0),
    measurementsCompleted: Number(r.measurements_completed ?? 0),
  }));

  const recentAggregated = (tsRows.results ?? [])
    .slice(-14)
    .reverse()
    .map((r) => ({
      dateIst: r.date_ist,
      totalEvents: Number(r.page_views ?? 0) + Number(r.measurements_completed ?? 0),
      sessions: Number(r.sessions_count ?? 0),
      completed: Number(r.measurements_completed ?? 0),
      failed: Number(r.measurements_failed ?? 0),
    }));

  return {
    overview,
    timeseries,
    tools: toDistribution(toolRows.results ?? []),
    browsers: toDistribution(browserRows.results ?? []),
    capabilities,
    recentAggregated,
  };
}
