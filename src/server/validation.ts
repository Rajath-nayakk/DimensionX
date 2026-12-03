import type {
  AnalyticsEventName,
  AnalyticsEventPayload,
  BrowserCategory,
  CapabilityTier,
} from '../types/analytics';

const ALLOWED_EVENTS = new Set<AnalyticsEventName>([
  'page_view',
  'session_started',
  'session_heartbeat',
  'session_ended',
  'camera_started',
  'camera_permission_denied',
  'ar_session_started',
  'ar_session_failed',
  'measurement_started',
  'measurement_completed',
  'measurement_failed',
  'tool_opened',
  'calibration_completed',
  'report_exported',
  'pwa_installed',
  'application_error',
]);

const ALLOWED_BROWSERS = new Set<BrowserCategory>([
  'Chrome',
  'Brave',
  'Samsung Internet',
  'Edge',
  'Firefox',
  'Safari',
  'Other',
]);

const ALLOWED_TIERS = new Set<CapabilityTier>([
  'advanced-ar',
  'standard-ar',
  'reference-only',
]);

const FORBIDDEN_PII_KEYS = new Set([
  'email',
  'phone',
  'ip',
  'image',
  'photo',
  'video',
  'dimensions',
  'notes',
  'lat',
  'lng',
  'latitude',
  'longitude',
]);

function isSafeId(val: unknown): val is string {
  return typeof val === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(val);
}

function sanitizeShortString(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

export function validateAnalyticsEvent(
  raw: unknown,
): { ok: true; data: AnalyticsEventPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Payload must be a JSON object' };
  }

  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_PII_KEYS.has(key.toLowerCase())) {
      return { ok: false, error: `Disallowed sensitive field: ${key}` };
    }
  }

  if (!isSafeId(obj.eventId) || !isSafeId(obj.visitorId) || !isSafeId(obj.sessionId)) {
    return { ok: false, error: 'Invalid eventId, visitorId, or sessionId format' };
  }

  if (typeof obj.eventName !== 'string' || !ALLOWED_EVENTS.has(obj.eventName as AnalyticsEventName)) {
    return { ok: false, error: 'Unsupported eventName' };
  }

  const browserCategory =
    typeof obj.browserCategory === 'string' && ALLOWED_BROWSERS.has(obj.browserCategory as BrowserCategory)
      ? (obj.browserCategory as BrowserCategory)
      : 'Other';

  const capabilityTier =
    typeof obj.capabilityTier === 'string' && ALLOWED_TIERS.has(obj.capabilityTier as CapabilityTier)
      ? (obj.capabilityTier as CapabilityTier)
      : 'reference-only';

  const deviceFormFactor =
    obj.deviceFormFactor === 'mobile' ||
    obj.deviceFormFactor === 'tablet' ||
    obj.deviceFormFactor === 'desktop'
      ? obj.deviceFormFactor
      : 'mobile';

  const durationMs =
    typeof obj.durationMs === 'number' && Number.isFinite(obj.durationMs) && obj.durationMs >= 0
      ? Math.min(obj.durationMs, 86_400_000)
      : undefined;

  return {
    ok: true,
    data: {
      eventId: obj.eventId,
      visitorId: obj.visitorId,
      sessionId: obj.sessionId,
      eventName: obj.eventName as AnalyticsEventName,
      path: sanitizeShortString(obj.path, 120),
      tool: sanitizeShortString(obj.tool, 48),
      mode: sanitizeShortString(obj.mode, 32),
      browserCategory,
      capabilityTier,
      deviceFormFactor,
      isStandalonePwa: Boolean(obj.isStandalonePwa),
      durationMs,
      errorCode: sanitizeShortString(obj.errorCode, 48),
    },
  };
}

export function validateHeartbeatPayload(
  raw: unknown,
): { ok: true; visitorId: string; sessionId: string; durationMs: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid JSON payload' };
  }
  const obj = raw as Record<string, unknown>;
  if (!isSafeId(obj.visitorId) || !isSafeId(obj.sessionId)) {
    return { ok: false, error: 'Invalid visitorId or sessionId' };
  }
  const durationMs =
    typeof obj.durationMs === 'number' && Number.isFinite(obj.durationMs) && obj.durationMs >= 0
      ? Math.min(Math.round(obj.durationMs), 86_400_000)
      : 0;
  return { ok: true, visitorId: obj.visitorId, sessionId: obj.sessionId, durationMs };
}
