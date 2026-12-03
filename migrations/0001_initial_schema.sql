-- DimensionX Privacy-First Analytics & Admin Session Schema (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS anonymous_visitors (
  visitor_id TEXT PRIMARY KEY,
  first_seen_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  first_seen_ist TEXT NOT NULL,
  last_seen_ist TEXT NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 1,
  browser_category TEXT NOT NULL DEFAULT 'Other',
  capability_tier TEXT NOT NULL DEFAULT 'reference-only'
);

CREATE INDEX IF NOT EXISTS idx_visitors_last_seen_ist ON anonymous_visitors(last_seen_ist);
CREATE INDEX IF NOT EXISTS idx_visitors_first_seen_ist ON anonymous_visitors(first_seen_ist);

CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  last_heartbeat_at INTEGER NOT NULL,
  ended_at INTEGER,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  date_ist TEXT NOT NULL,
  browser_category TEXT NOT NULL DEFAULT 'Other',
  capability_tier TEXT NOT NULL DEFAULT 'reference-only',
  device_form_factor TEXT NOT NULL DEFAULT 'mobile',
  is_standalone_pwa INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (visitor_id) REFERENCES anonymous_visitors(visitor_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_date_ist ON sessions(date_ist);
CREATE INDEX IF NOT EXISTS idx_sessions_heartbeat ON sessions(last_heartbeat_at);
CREATE INDEX IF NOT EXISTS idx_sessions_visitor ON sessions(visitor_id);

CREATE TABLE IF NOT EXISTS analytics_events (
  event_id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  event_name TEXT NOT NULL,
  path TEXT,
  tool TEXT,
  mode TEXT,
  browser_category TEXT,
  capability_tier TEXT,
  error_code TEXT,
  created_at INTEGER NOT NULL,
  date_ist TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_date_name ON analytics_events(date_ist, event_name);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON analytics_events(created_at);

CREATE TABLE IF NOT EXISTS daily_statistics (
  date_ist TEXT PRIMARY KEY,
  page_views INTEGER NOT NULL DEFAULT 0,
  sessions_count INTEGER NOT NULL DEFAULT 0,
  camera_started INTEGER NOT NULL DEFAULT 0,
  measurements_started INTEGER NOT NULL DEFAULT 0,
  measurements_completed INTEGER NOT NULL DEFAULT 0,
  measurements_failed INTEGER NOT NULL DEFAULT 0,
  pwa_installs INTEGER NOT NULL DEFAULT 0,
  app_errors INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tool_statistics (
  date_ist TEXT NOT NULL,
  tool TEXT NOT NULL,
  opens INTEGER NOT NULL DEFAULT 0,
  completions INTEGER NOT NULL DEFAULT 0,
  failures INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (date_ist, tool)
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires ON admin_sessions(expires_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback_reports (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  compat_json TEXT,
  created_at INTEGER NOT NULL
);
