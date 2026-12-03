import React, { useCallback, useEffect, useState } from 'react';
import { Lock, LogOut, Download, RefreshCw, Activity } from 'lucide-react';
import type { AdminAnalyticsBundle, DateRangePreset } from '../types/analytics';

const PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
];

export const AdminPage: React.FC = () => {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [preset, setPreset] = useState<DateRangePreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [bundle, setBundle] = useState<AdminAnalyticsBundle | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  const fetchAnalytics = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const params = new URLSearchParams({ range: preset });
      if (preset === 'custom' && customStart && customEnd) {
        params.set('start', customStart);
        params.set('end', customEnd);
      }
      const res = await fetch(`/api/admin/overview?${params.toString()}`, {
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) {
        throw new Error('Unable to load analytics data.');
      }
      const data = (await res.json()) as AdminAnalyticsBundle;
      if (!data?.overview) {
        throw new Error('Invalid analytics payload.');
      }
      setBundle(data);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Analytics query failed.');
    } finally {
      setLoadingData(false);
    }
  }, [preset, customStart, customEnd]);

  useEffect(() => {
    const checkSession = async (): Promise<void> => {
      try {
        const res = await fetch('/api/admin/session', { credentials: 'same-origin' });
        const isJson = res.headers.get('content-type')?.includes('application/json') ?? false;
        if (!res.ok || !isJson) {
          setAuthenticated(false);
          return;
        }
        const data = (await res.json()) as { authenticated?: boolean };
        setAuthenticated(data.authenticated === true);
      } catch {
        setAuthenticated(false);
      } finally {
        setAuthChecked(true);
      }
    };
    void checkSession();
  }, []);

  useEffect(() => {
    if (authenticated) {
      void fetchAnalytics();
    }
  }, [authenticated, fetchAnalytics]);

  const handleLogin = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setLoggingIn(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Authentication failed');
      }
      setPassword('');
      setAuthenticated(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async (): Promise<void> => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
    setAuthenticated(false);
    setBundle(null);
  };

  if (!authChecked) {
    return (
      <div className="py-20 text-center text-sm text-slate-400">
        Verifying administrator session…
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto py-12">
        <form
          onSubmit={(e) => void handleLogin(e)}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-lg"
        >
          <div className="flex items-center gap-2 text-cyan-400">
            <Lock className="h-5 w-5" />
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              DimensionX Admin Analytics
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Private server-authenticated dashboard. All analytics are restricted to verified
            administrator sessions.
          </p>
          <div>
            <label htmlFor="admin-pw" className="block text-xs font-medium text-slate-400 mb-1">
              Administrator Password
            </label>
            <input
              id="admin-pw"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5 text-sm"
            />
          </div>
          {authError && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-2.5 text-xs text-rose-400">
              {authError}
            </div>
          )}
          <button
            type="submit"
            disabled={loggingIn}
            className="w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {loggingIn ? 'Authenticating…' : 'Sign In'}
          </button>
        </form>
      </div>
    );
  }

  const ov = bundle?.overview;
  const maxSeriesVisits = Math.max(1, ...(bundle?.timeseries.map((p) => p.visits) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Activity className="h-5 w-5 text-cyan-400" /> DimensionX Private Analytics (IST)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Timezone: Asia/Kolkata (UTC+05:30) ·{' '}
            {ov ? `${ov.rangeStartIst} to ${ov.rangeEndIst}` : 'Loading…'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchAnalytics()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <a
            href={`/api/admin/export?range=${preset}&format=csv`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </a>
          <a
            href={`/api/admin/export?range=${preset}&format=json`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> JSON
          </a>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Date Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPreset(p.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
              preset === p.id
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-400'
                : 'border-slate-300 dark:border-slate-700'
            }`}
          >
            {p.label}
          </button>
        ))}
        {preset === 'custom' && (
          <div className="flex items-center gap-2 text-xs">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded border border-slate-700 bg-transparent px-2 py-1"
            />
            <span>to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded border border-slate-700 bg-transparent px-2 py-1"
            />
          </div>
        )}
      </div>

      {dataError && (
        <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-400">
          {dataError}
        </div>
      )}

      {ov && (
        <>
          {/* Overview KPI Grid */}
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['Total Visits', ov.totalWebsiteVisits],
              ['Est. Unique Browsers', ov.estimatedUniqueBrowsers],
              ['Total Sessions', ov.totalSessions],
              ['Active (Last 5m)', ov.recentlyActiveBrowsers],
              ["Today's Browsers", ov.todayUsers],
              ["Yesterday's Browsers", ov.yesterdayUsers],
              ['DAU / WAU / MAU', `${ov.dailyActiveBrowsers}/${ov.weeklyActiveBrowsers}/${ov.monthlyActiveBrowsers}`],
              ['New / Returning', `${ov.newVisitors} / ${ov.returningVisitors}`],
              ['Camera Started', ov.cameraSessionsStarted],
              ['Measurements Done', `${ov.measurementsCompleted} / ${ov.measurementsAttempted}`],
              ['Completion Rate', `${ov.measurementCompletionRate}%`],
              ['Meas. Failures', ov.measurementsFailed],
              ['Advanced AR Rate', `${ov.advancedArSupportRate}%`],
              ['Reference Usage', `${ov.referenceModeUsageRate}%`],
              ['PWA Installs', ov.pwaInstallCount],
              ['Avg Session', `${ov.averageSessionDurationSeconds}s`],
              ['App Errors', ov.applicationErrors],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-3"
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
                <div className="text-lg font-bold font-mono-tabular text-slate-900 dark:text-slate-100 mt-0.5">
                  {val}
                </div>
              </div>
            ))}
          </div>

          {/* Time Series Chart */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-5 space-y-3">
            <h2 className="text-sm font-semibold">Daily Usage & Completed Measurements (IST)</h2>
            {bundle.timeseries.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No usage events recorded in this date range yet.
              </p>
            ) : (
              <div className="flex items-end gap-1.5 h-44 pt-4 overflow-x-auto">
                {bundle.timeseries.map((pt) => {
                  const barH = Math.max(6, Math.round((pt.visits / maxSeriesVisits) * 140));
                  return (
                    <div
                      key={pt.dateIst}
                      className="flex flex-col items-center gap-1 min-w-[28px] flex-1"
                      title={`${pt.dateIst}: ${pt.visits} visits, ${pt.uniqueBrowsers} browsers, ${pt.measurementsCompleted} completed`}
                    >
                      <div
                        className="w-full max-w-[28px] rounded-t bg-cyan-500/80"
                        style={{ height: `${barH}px` }}
                      />
                      <span className="text-[9px] font-mono-tabular text-slate-500">
                        {pt.dateIst.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Distributions */}
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ['Tool Popularity', bundle.tools],
              ['Browser Distribution', bundle.browsers],
              ['Device Capability Tiers', bundle.capabilities],
            ].map(([title, items]) => (
              <div
                key={String(title)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-4 space-y-3"
              >
                <h3 className="text-sm font-semibold">{title as string}</h3>
                {(items as typeof bundle.tools).length === 0 ? (
                  <p className="text-xs text-slate-500">No recorded data yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(items as typeof bundle.tools).map((item) => (
                      <div key={item.label} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span>{item.label}</span>
                          <span className="font-mono-tabular text-slate-400">
                            {item.count} ({item.percentage}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-cyan-400 rounded-full"
                            style={{ width: `${item.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Recent Aggregated Activity */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-4 overflow-x-auto">
            <h3 className="text-sm font-semibold mb-3">Recent Aggregated Daily Activity (IST)</h3>
            {bundle.recentAggregated.length === 0 ? (
              <p className="text-xs text-slate-500">Empty — waiting for first real visitor events.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2">Date (IST)</th>
                    <th className="py-2">Sessions</th>
                    <th className="py-2">Completed</th>
                    <th className="py-2">Failed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-tabular">
                  {bundle.recentAggregated.map((row) => (
                    <tr key={row.dateIst}>
                      <td className="py-2">{row.dateIst}</td>
                      <td className="py-2">{row.sessions}</td>
                      <td className="py-2 text-emerald-400">{row.completed}</td>
                      <td className="py-2 text-rose-400">{row.failed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
};
