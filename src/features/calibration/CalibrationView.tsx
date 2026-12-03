import React, { useState } from 'react';
import { Sliders, Download, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useAppContext } from '../../app/AppContext';
import { saveCalibrationFactor } from '../../database/db';
import { triggerBlobDownload } from '../../services/reportGenerator';

export const CalibrationView: React.FC = () => {
  const { calibrationFactor, refreshCalibration } = useAppContext();
  const [actualCm, setActualCm] = useState(30);
  const [measuredCm, setMeasuredCm] = useState(30);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const computedFactor =
    actualCm > 0 && measuredCm > 0 ? actualCm / measuredCm : 1.0;

  const handleApply = async (): Promise<void> => {
    const clamped = Math.max(0.5, Math.min(2.0, computedFactor));
    await saveCalibrationFactor(clamped, actualCm / 100, measuredCm / 100);
    await refreshCalibration();
    setSavedNotice(`Calibration scale factor saved: ${clamped.toFixed(4)}×`);
  };

  const handleReset = async (): Promise<void> => {
    await saveCalibrationFactor(1.0);
    await refreshCalibration();
    setActualCm(30);
    setMeasuredCm(30);
    setSavedNotice('Calibration reset to 1.0000× (unscaled).');
  };

  const downloadCalibrationMarkerSvg = (): void => {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="120mm" height="120mm" viewBox="0 0 120 120">
  <rect width="120" height="120" fill="#ffffff"/>
  <rect x="10" y="10" width="100" height="100" fill="none" stroke="#0b0f17" stroke-width="0.6"/>
  <path d="M10 20 L10 10 L20 10 M100 10 L110 10 L110 20 M10 100 L10 110 L20 110 M100 110 L110 110 L110 100" fill="none" stroke="#0284c7" stroke-width="1.5"/>
  <text x="60" y="56" font-family="sans-serif" font-size="5" text-anchor="middle" fill="#0b0f17">DimensionX Calibration Target</text>
  <text x="60" y="64" font-family="monospace" font-size="4.5" text-anchor="middle" fill="#0284c7">100.0 mm × 100.0 mm</text>
  <text x="60" y="72" font-family="sans-serif" font-size="3.2" text-anchor="middle" fill="#475569">Print at 100% actual size (disable fit-to-page) and verify with a ruler.</text>
</svg>`;
    triggerBlobDownload(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      'dimensionx-calibration-100mm.svg',
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Sliders className="h-4 w-4 text-cyan-400" /> Device Scale Calibration
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Measure a physical ruler (e.g. 30 cm) in AR or Reference Mode and enter the reading
              to compensate for subtle device-specific scale bias.
            </p>
          </div>
          <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 px-3 py-1 text-xs font-mono-tabular text-cyan-400">
            Active Factor: {calibrationFactor.toFixed(4)}×
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <label>
            True Physical Length (cm)
            <input
              type="number"
              step="0.1"
              min="1"
              value={actualCm}
              onChange={(e) => setActualCm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono-tabular"
            />
          </label>
          <label>
            Observed Reading (cm)
            <input
              type="number"
              step="0.1"
              min="1"
              value={measuredCm}
              onChange={(e) => setMeasuredCm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono-tabular"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleApply()}
            className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Save Factor ({computedFactor.toFixed(4)}×)
          </button>
          <button
            type="button"
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset to 1.0000×
          </button>
          <button
            type="button"
            onClick={downloadCalibrationMarkerSvg}
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-medium text-cyan-400"
          >
            <Download className="h-3.5 w-3.5" /> Download 100×100 mm Target (SVG)
          </button>
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            <span>{savedNotice}</span>
          </div>
        )}
      </div>
    </div>
  );
};
