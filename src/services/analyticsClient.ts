import type { AnalyticsEventName, AnalyticsEventPayload } from '../types/analytics';
import {
  detectCoarseBrowserCategory,
  detectDeviceFormFactor,
} from '../engines/calibration/deviceCapabilities';

const VISITOR_STORAGE_KEY = 'dimensionx_anon_visitor_id';
const OPT_OUT_STORAGE_KEY = 'dimensionx_analytics_opt_out';
const SESSION_STORAGE_KEY = 'dimensionx_anon_session_id';

const HEARTBEAT_INTERVAL_MS = 60_000; // Quota-conscious 60s active-visibility heartbeat

export function isAnalyticsOptedOut(): boolean {
  try {
    return localStorage.getItem(OPT_OUT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAnalyticsOptOut(optOut: boolean): void {
  try {
    if (optOut) {
      localStorage.setItem(OPT_OUT_STORAGE_KEY, 'true');
      localStorage.removeItem(VISITOR_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.removeItem(OPT_OUT_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable
  }
}

function getOrCreateVisitorId(): string | null {
  if (isAnalyticsOptedOut()) return null;
  try {
    let id = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function getOrCreateSessionId(): string | null {
  if (isAnalyticsOptedOut()) return null;
  try {
    let id = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(SESSION_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

class AnalyticsClient {
  private heartbeatTimer: number | null = null;
  private lastHeartbeatAt = 0;
  private sessionStartedAt = Date.now();
  private started = false;

  async track(
    eventName: AnalyticsEventName,
    details?: Omit<
      AnalyticsEventPayload,
      'eventId' | 'visitorId' | 'sessionId' | 'eventName' | 'browserCategory' | 'deviceFormFactor' | 'isStandalonePwa'
    >,
  ): Promise<void> {
    if (isAnalyticsOptedOut()) return;
    const visitorId = getOrCreateVisitorId();
    const sessionId = getOrCreateSessionId();
    if (!visitorId || !sessionId) return;

    const payload: AnalyticsEventPayload = {
      eventId: crypto.randomUUID(),
      visitorId,
      sessionId,
      eventName,
      browserCategory: detectCoarseBrowserCategory(navigator.userAgent),
      deviceFormFactor: detectDeviceFormFactor(window.innerWidth),
      isStandalonePwa: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
      ...details,
    };

    try {
      await fetch('/api/analytics/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: eventName === 'session_ended',
      });
    } catch {
      // Analytics failures must never interrupt measurement functionality
    }
  }

  private async sendHeartbeat(): Promise<void> {
    if (isAnalyticsOptedOut() || document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (now - this.lastHeartbeatAt < 45_000) return;

    const visitorId = getOrCreateVisitorId();
    const sessionId = getOrCreateSessionId();
    if (!visitorId || !sessionId) return;

    this.lastHeartbeatAt = now;
    try {
      await fetch('/api/analytics/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          sessionId,
          durationMs: now - this.sessionStartedAt,
        }),
      });
    } catch {
      // Silent fail
    }
  }

  startLifecycleTracking(): () => void {
    if (this.started || isAnalyticsOptedOut()) {
      return () => {};
    }
    this.started = true;
    this.sessionStartedAt = Date.now();

    void this.track('session_started', { path: window.location.pathname });

    this.heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void this.sendHeartbeat();
      }
    }, HEARTBEAT_INTERVAL_MS);

    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        void this.sendHeartbeat();
      }
    };

    const onPageHide = (): void => {
      void this.track('session_ended', {
        path: window.location.pathname,
        durationMs: Date.now() - this.sessionStartedAt,
      });
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      if (this.heartbeatTimer !== null) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      this.started = false;
    };
  }
}

export const analyticsClient = new AnalyticsClient();
