import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw } from 'lucide-react';
import type { DeviceCapabilities, MeasurementMode } from '../types/measurement';

interface CapabilitySummaryCardProps {
  capabilities: DeviceCapabilities | null;
  selectedMode: MeasurementMode;
  onSelectMode: (mode: MeasurementMode) => void;
  onRefresh?: () => void;
}

const MODE_LABELS: Record<MeasurementMode, { title: string; subtitle: string }> = {
  'advanced-ar': {
    title: 'Mode A — Advanced AR',
    subtitle: 'WebXR immersive-ar + hit-test + depth sensing & stabilization',
  },
  'standard-ar': {
    title: 'Mode B — Standard AR',
    subtitle: 'WebXR immersive-ar + surface hit-test & 3D spatial tracking',
  },
  reference: {
    title: 'Mode C — Universal Reference',
    subtitle: 'Calibrated camera/photo planar homography using a known-size reference',
  },
};

export const CapabilitySummaryCard: React.FC<CapabilitySummaryCardProps> = ({
  capabilities,
  selectedMode,
  onSelectMode,
  onRefresh,
}) => {
  if (!capabilities) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 text-sm text-slate-500">
        Inspecting runtime WebXR, camera, and sensor capabilities…
      </div>
    );
  }

  const checks: Array<{ label: string; ok: boolean; note?: string }> = [
    { label: 'Secure HTTPS Context', ok: capabilities.isSecureContext },
    {
      label: 'Camera MediaDevices API',
      ok: capabilities.hasCameraApi,
      note: capabilities.cameraPermission === 'denied' ? 'Permission denied' : undefined,
    },
    { label: 'WebXR Immersive AR', ok: capabilities.supportsImmersiveAR },
    { label: 'WebXR Hit Test', ok: capabilities.supportsHitTest },
    { label: 'WebXR Depth Sensing', ok: capabilities.supportsDepthSensing },
    { label: 'Device Orientation Sensors', ok: capabilities.supportsDeviceOrientation },
    { label: 'WebGL Graphics', ok: capabilities.supportsWebGL },
    { label: 'Local IndexedDB Storage', ok: capabilities.supportsIndexedDB },
  ];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Device Measurement Modes
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Recommended for this browser:{' '}
            <span className="font-medium text-cyan-600 dark:text-cyan-400">
              {MODE_LABELS[capabilities.recommendedMode].title}
            </span>
          </p>
        </div>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Recheck
          </button>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {(['advanced-ar', 'standard-ar', 'reference'] as MeasurementMode[]).map((mode) => {
          const supported = capabilities.supportedModes.includes(mode);
          const active = selectedMode === mode;
          return (
            <button
              key={mode}
              type="button"
              disabled={!supported}
              onClick={() => onSelectMode(mode)}
              className={`text-left rounded-lg border p-3 transition-colors ${
                active
                  ? 'border-cyan-500 bg-cyan-500/10 text-slate-900 dark:text-slate-50'
                  : supported
                    ? 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
                    : 'border-slate-200/60 dark:border-slate-800/60 opacity-45 cursor-not-allowed text-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold">{MODE_LABELS[mode].title}</span>
                {!supported && <span className="text-[10px] uppercase">Unavailable</span>}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                {MODE_LABELS[mode].subtitle}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
        {checks.map((c) => (
          <div
            key={c.label}
            className="flex items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 px-2.5 py-2 text-xs border border-slate-200/70 dark:border-slate-800/80"
          >
            {c.ok ? (
              c.note ? (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              )
            ) : (
              <XCircle className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            )}
            <span className="truncate text-slate-700 dark:text-slate-300" title={c.note ?? c.label}>
              {c.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
