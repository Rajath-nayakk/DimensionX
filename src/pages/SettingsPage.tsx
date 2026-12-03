import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings, Shield, Trash2, Download, CheckCircle2 } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { UnitSelector } from '../components/UnitSelector';
import { clearAllLocalData } from '../database/db';

export const SettingsPage: React.FC = () => {
  const {
    theme,
    toggleTheme,
    unit,
    setUnit,
    calibrationFactor,
    analyticsOptOut,
    updateAnalyticsOptOut,
    canInstallPwa,
    isInstalledPwa,
    triggerPwaInstall,
  } = useAppContext();

  const [cleared, setCleared] = useState(false);

  const handleClear = async (): Promise<void> => {
    await clearAllLocalData();
    setCleared(true);
    setTimeout(() => setCleared(false), 4000);
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
          <Settings className="h-5 w-5 text-cyan-400" /> Settings & Privacy Controls
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Customize units, appearance, calibration, local storage, and anonymous analytics.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 divide-y divide-slate-200 dark:divide-slate-800">
        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium">Theme Appearance</div>
            <div className="text-xs text-slate-500">Charcoal dark mode or crisp daylight light mode</div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium capitalize"
          >
            {theme} Mode
          </button>
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium">Default Length Unit</div>
            <div className="text-xs text-slate-500">Applied across rulers, history, and reports</div>
          </div>
          <UnitSelector value={unit} onChange={setUnit} />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium">Device Scale Calibration</div>
            <div className="text-xs text-slate-500 font-mono-tabular">
              Current multiplier: {calibrationFactor.toFixed(4)}×
            </div>
          </div>
          <Link
            to="/tools?tab=calibration"
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium hover:border-cyan-500"
          >
            Calibrate
          </Link>
        </div>

        <div className="p-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-medium flex items-center gap-1.5">
              <Shield className="h-4 w-4 text-emerald-400" /> Opt Out of Anonymous Usage Analytics
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              When enabled, DimensionX immediately deletes your anonymous first-party browser ID
              and stops sending any page/tool/heartbeat events.
            </p>
          </div>
          <input
            type="checkbox"
            aria-label="Opt out of anonymous usage analytics"
            checked={analyticsOptOut}
            onChange={(e) => updateAnalyticsOptOut(e.target.checked)}
            className="h-5 w-5 accent-cyan-500 mt-1"
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium">Progressive Web App (PWA)</div>
            <div className="text-xs text-slate-500">
              {isInstalledPwa
                ? 'Installed as standalone app.'
                : canInstallPwa
                  ? 'Ready to install for offline calculator & history access.'
                  : 'Use your browser menu ("Add to Home screen" / "Install app") if supported.'}
            </div>
          </div>
          {canInstallPwa && (
            <button
              type="button"
              onClick={() => void triggerPwaInstall()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
            >
              <Download className="h-3.5 w-3.5" /> Install
            </button>
          )}
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-rose-400">Delete All Local Data</div>
            <div className="text-xs text-slate-500">
              Permanently clears saved measurements, projects, room plans, and calibration from IndexedDB.
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClear()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear Data
          </button>
        </div>
      </div>

      {cleared && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-4 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          All local IndexedDB measurement records and calibrations have been cleared.
        </div>
      )}
    </div>
  );
};
