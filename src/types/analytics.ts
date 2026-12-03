export type AnalyticsEventName =
  | 'page_view'
  | 'session_started'
  | 'session_heartbeat'
  | 'session_ended'
  | 'camera_started'
  | 'camera_permission_denied'
  | 'ar_session_started'
  | 'ar_session_failed'
  | 'measurement_started'
  | 'measurement_completed'
  | 'measurement_failed'
  | 'tool_opened'
  | 'calibration_completed'
  | 'report_exported'
  | 'pwa_installed'
  | 'application_error';

export type BrowserCategory =
  | 'Chrome'
  | 'Brave'
  | 'Samsung Internet'
  | 'Edge'
  | 'Firefox'
  | 'Safari'
  | 'Other';

export type CapabilityTier = 'advanced-ar' | 'standard-ar' | 'reference-only';

export interface AnalyticsEventPayload {
  eventId: string;
  visitorId: string;
  sessionId: string;
  eventName: AnalyticsEventName;
  path?: string;
  tool?: string;
  mode?: string;
  browserCategory?: BrowserCategory;
  capabilityTier?: CapabilityTier;
  deviceFormFactor?: 'mobile' | 'tablet' | 'desktop';
  isStandalonePwa?: boolean;
  durationMs?: number;
  errorCode?: string;
}

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | '90d'
  | 'all'
  | 'custom';

export interface AdminOverviewStats {
  totalWebsiteVisits: number;
  estimatedUniqueBrowsers: number;
  totalSessions: number;
  todayUsers: number;
  yesterdayUsers: number;
  dailyActiveBrowsers: number;
  weeklyActiveBrowsers: number;
  monthlyActiveBrowsers: number;
  recentlyActiveBrowsers: number;
  newVisitors: number;
  returningVisitors: number;
  cameraSessionsStarted: number;
  measurementsAttempted: number;
  measurementsCompleted: number;
  measurementsFailed: number;
  measurementCompletionRate: number;
  advancedArSupportRate: number;
  referenceModeUsageRate: number;
  pwaInstallCount: number;
  averageSessionDurationSeconds: number;
  applicationErrors: number;
  rangeStartIst: string;
  rangeEndIst: string;
}

export interface TimeSeriesPoint {
  dateIst: string;
  visits: number;
  uniqueBrowsers: number;
  sessions: number;
  measurementsCompleted: number;
}

export interface DistributionItem {
  label: string;
  count: number;
  percentage: number;
}

export interface AdminAnalyticsBundle {
  overview: AdminOverviewStats;
  timeseries: TimeSeriesPoint[];
  tools: DistributionItem[];
  browsers: DistributionItem[];
  capabilities: DistributionItem[];
  recentAggregated: Array<{
    dateIst: string;
    totalEvents: number;
    sessions: number;
    completed: number;
    failed: number;
  }>;
}
