import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { RoomScannerView } from '../features/room-scanner/RoomScannerView';
import { HumanHeightView } from '../features/human-height/HumanHeightView';
import { FitCheckerView } from '../features/fit-checker/FitCheckerView';
import { ConstructionToolsView } from '../features/construction/ConstructionToolsView';
import { DigitalLevelView } from '../features/measurement/DigitalLevelView';
import { CalculatorsView } from '../features/measurement/CalculatorsView';
import { CalibrationView } from '../features/calibration/CalibrationView';
import { analyticsClient } from '../services/analyticsClient';

type ToolTab =
  | 'room-scanner'
  | 'human-height'
  | 'fit-checker'
  | 'construction'
  | 'calculators'
  | 'level'
  | 'calibration';

const TABS: Array<{ id: ToolTab; label: string }> = [
  { id: 'room-scanner', label: 'Room Scanner' },
  { id: 'human-height', label: 'Human Height' },
  { id: 'fit-checker', label: 'Fit Checker' },
  { id: 'construction', label: 'Construction' },
  { id: 'calculators', label: 'Area & Volume' },
  { id: 'level', label: 'Digital Level' },
  { id: 'calibration', label: 'Calibration' },
];

export const ToolsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as ToolTab | null) ?? 'room-scanner';
  const [tab, setTab] = useState<ToolTab>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'room-scanner',
  );
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void analyticsClient.track('tool_opened', { tool: tab });
  }, [tab]);

  const handleSelect = (next: ToolTab): void => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  const handleSaved = (msg: string): void => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Spatial & Planning Utilities</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Offline-ready calculators, room floor planner, fit checker, sensor level, and calibration.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleSelect(t.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === t.id
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-500'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-300">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </span>
          <Link to="/history" className="underline font-semibold">
            View History
          </Link>
        </div>
      )}

      {tab === 'room-scanner' && <RoomScannerView onSaved={handleSaved} />}
      {tab === 'human-height' && <HumanHeightView onSaved={handleSaved} />}
      {tab === 'fit-checker' && <FitCheckerView />}
      {tab === 'construction' && <ConstructionToolsView />}
      {tab === 'calculators' && <CalculatorsView onSaved={handleSaved} />}
      {tab === 'level' && <DigitalLevelView />}
      {tab === 'calibration' && <CalibrationView />}
    </div>
  );
};
