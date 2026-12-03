import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Box } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import type { ToolCategory } from '../types/measurement';
import { WebXRMeasurementView } from '../features/measurement/WebXRMeasurementView';
import { ReferenceMeasurementView } from '../features/measurement/ReferenceMeasurementView';
import { CapabilitySummaryCard } from '../components/CapabilitySummaryCard';
import { analyticsClient } from '../services/analyticsClient';

const MEASURE_TOOLS: Array<{ id: ToolCategory; label: string }> = [
  { id: 'ar-ruler', label: 'AR Ruler' },
  { id: 'height', label: 'Height' },
  { id: 'width', label: 'Width' },
  { id: 'object-dimensions', label: 'Object L×W×H' },
  { id: 'area', label: 'Planar Area' },
  { id: 'angle', label: 'Angle Finder' },
  { id: 'circle', label: 'Circle Ø / R' },
];

export const MeasurePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    capabilities,
    selectedMode,
    setSelectedMode,
    refreshCapabilities,
    unit,
    setUnit,
    calibrationFactor,
  } = useAppContext();

  const initialTool = (searchParams.get('tool') as ToolCategory | null) ?? 'ar-ruler';
  const [tool, setTool] = useState<ToolCategory>(initialTool);
  const [toast, setToast] = useState<string | null>(null);
  const [showCaps, setShowCaps] = useState(false);

  // Manual/Combined Object Dimensions quick helper state
  const [objL, setObjL] = useState(0);
  const [objW, setObjW] = useState(0);
  const [objH, setObjH] = useState(0);

  useEffect(() => {
    void analyticsClient.track('tool_opened', { tool, mode: selectedMode });
  }, [tool, selectedMode]);

  const selectTool = (next: ToolCategory): void => {
    setTool(next);
    setSearchParams({ tool: next });
  };

  const handleSaved = (msg: string): void => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Spatial Measurement Workspace</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active mode:{' '}
            <span className="font-semibold text-cyan-500">
              {selectedMode === 'advanced-ar'
                ? 'Mode A — Advanced AR'
                : selectedMode === 'standard-ar'
                  ? 'Mode B — Standard AR'
                  : 'Mode C — Universal Reference'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCaps((v) => !v)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:border-cyan-500"
        >
          {showCaps ? 'Hide Mode Switcher' : 'Switch Mode / Capabilities'}
        </button>
      </div>

      {showCaps && (
        <CapabilitySummaryCard
          capabilities={capabilities}
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          onRefresh={() => void refreshCapabilities()}
        />
      )}

      {/* Tool Selector */}
      <div className="flex flex-wrap gap-1.5">
        {MEASURE_TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTool(t.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              tool === t.id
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

      {tool === 'object-dimensions' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Box className="h-4 w-4 text-cyan-400" />
            Object Dimensions Recorder (Measure L, W, H below and record values in m)
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <label>
              Length (m)
              <input
                type="number"
                step="0.01"
                value={objL}
                onChange={(e) => setObjL(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-mono-tabular"
              />
            </label>
            <label>
              Width (m)
              <input
                type="number"
                step="0.01"
                value={objW}
                onChange={(e) => setObjW(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-mono-tabular"
              />
            </label>
            <label>
              Height (m)
              <input
                type="number"
                step="0.01"
                value={objH}
                onChange={(e) => setObjH(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-mono-tabular"
              />
            </label>
          </div>
          {objL > 0 && objW > 0 && objH > 0 && (
            <p className="text-xs font-mono-tabular text-cyan-400">
              Bounding Volume Approximation: {(objL * objW * objH).toFixed(4)} m³ (
              {(objL * objW * objH * 1000).toFixed(1)} L)
            </p>
          )}
        </div>
      )}

      {selectedMode === 'reference' ? (
        <ReferenceMeasurementView
          tool={tool}
          unit={unit}
          calibrationFactor={calibrationFactor}
          onSaved={handleSaved}
        />
      ) : (
        <WebXRMeasurementView
          mode={selectedMode}
          tool={tool}
          unit={unit}
          calibrationFactor={calibrationFactor}
          onChangeUnit={setUnit}
          onExit={() => setSelectedMode('reference')}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};
