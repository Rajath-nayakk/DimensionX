import React from 'react';
import type { TrackingQualityState } from '../types/measurement';

const STATE_CONFIG: Record<
  TrackingQualityState,
  { label: string; badgeClass: string; dotClass: string }
> = {
  initializing: {
    label: 'Initializing',
    badgeClass: 'bg-slate-800 text-slate-200 border-slate-700',
    dotClass: 'bg-slate-400',
  },
  'move-device-slowly': {
    label: 'Move device slowly',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    dotClass: 'bg-amber-400',
  },
  'scanning-surface': {
    label: 'Scanning surface',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
    dotClass: 'bg-cyan-400',
  },
  'ready-to-measure': {
    label: 'Ready to measure',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/50',
    dotClass: 'bg-cyan-400',
  },
  'stable-tracking': {
    label: 'Stable tracking',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    dotClass: 'bg-emerald-400',
  },
  'unstable-tracking': {
    label: 'Unstable tracking',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    dotClass: 'bg-amber-400',
  },
  'insufficient-surface': {
    label: 'Insufficient surface information',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    dotClass: 'bg-amber-400',
  },
  'calibration-recommended': {
    label: 'Calibration recommended',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    dotClass: 'bg-amber-400',
  },
  unavailable: {
    label: 'Measurement unavailable',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    dotClass: 'bg-rose-400',
  },
};

export const TrackingBadge: React.FC<{ state: TrackingQualityState; detail?: string }> = ({
  state,
  detail,
}) => {
  const cfg = STATE_CONFIG[state];
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${cfg.badgeClass}`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dotClass}`} />
      <span>{cfg.label}</span>
      {detail && <span className="opacity-75 font-mono-tabular">· {detail}</span>}
    </div>
  );
};
