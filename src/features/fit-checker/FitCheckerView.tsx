import React, { useMemo, useState } from 'react';
import { Box, CheckCircle2, AlertTriangle, XCircle, HelpCircle } from 'lucide-react';
import { evaluateSmartFit } from '../../engines/geometry/fitChecker';
import { useAppContext } from '../../app/AppContext';
import { formatLength } from '../../engines/geometry/units';

const PRESETS = [
  { label: 'Double-Door Refrigerator', obj: [0.85, 0.78, 1.82], space: [0.95, 0.85, 1.95], door: [0.88, 2.05] },
  { label: '3-Seater Sofa', obj: [2.15, 0.92, 0.86], space: [2.4, 1.1, 1.2], door: [0.85, 2.05] },
  { label: 'Front-Load Washing Machine', obj: [0.6, 0.62, 0.85], space: [0.68, 0.7, 0.92], door: [0.75, 2.0] },
  { label: 'Queen Bed Frame', obj: [2.05, 1.6, 0.95], space: [3.2, 2.8, 2.8], door: [0.9, 2.05] },
  { label: '65-inch Wall TV', obj: [1.45, 0.08, 0.84], space: [1.65, 0.25, 1.1], door: [0.9, 2.05] },
];

export const FitCheckerView: React.FC = () => {
  const { unit } = useAppContext();

  const [objL, setObjL] = useState(0.85);
  const [objW, setObjW] = useState(0.78);
  const [objH, setObjH] = useState(1.82);

  const [spaceL, setSpaceL] = useState(0.95);
  const [spaceW, setSpaceW] = useState(0.85);
  const [spaceH, setSpaceH] = useState(1.95);

  const [includeDoor, setIncludeDoor] = useState(true);
  const [doorW, setDoorW] = useState(0.88);
  const [doorH, setDoorH] = useState(2.05);
  const [clearanceCm, setClearanceCm] = useState(2);
  const [allowRotation, setAllowRotation] = useState(true);
  const [allowTilting, setAllowTilting] = useState(true);

  const result = useMemo(
    () =>
      evaluateSmartFit({
        objectDims: { length: objL, width: objW, height: objH },
        spaceDims: { length: spaceL, width: spaceW, height: spaceH },
        doorwayDims: includeDoor ? { width: doorW, height: doorH } : undefined,
        requiredClearanceMeters: clearanceCm / 100,
        allowRotationInSpace: allowRotation,
        allowTiltingInDoorway: allowTilting,
      }),
    [objL, objW, objH, spaceL, spaceW, spaceH, includeDoor, doorW, doorH, clearanceCm, allowRotation, allowTilting],
  );

  const verdictBadge = {
    likely_fits: {
      label: 'Likely Fits',
      cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
      Icon: CheckCircle2,
    },
    tight_clearance: {
      label: 'Tight Clearance',
      cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
      Icon: AlertTriangle,
    },
    does_not_fit: {
      label: 'Does Not Fit',
      cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
      Icon: XCircle,
    },
    insufficient_information: {
      label: 'Insufficient Information',
      cls: 'border-slate-500/40 bg-slate-500/15 text-slate-300',
      Icon: HelpCircle,
    },
  }[result.verdict];

  const VerdictIcon = verdictBadge.Icon;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Box className="h-4 w-4 text-cyan-400" /> Smart Fit Checker
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Check if appliances or furniture fit into an allocated space and pass through a doorway.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setObjL(p.obj[0]!);
                  setObjW(p.obj[1]!);
                  setObjH(p.obj[2]!);
                  setSpaceL(p.space[0]!);
                  setSpaceW(p.space[1]!);
                  setSpaceH(p.space[2]!);
                  setDoorW(p.door[0]!);
                  setDoorH(p.door[1]!);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] hover:border-cyan-500"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3 pt-2">
          <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <h3 className="text-xs font-semibold uppercase text-slate-500">Object Dimensions (m)</h3>
            <label className="block text-xs">
              Length (m)
              <input
                type="number"
                step="0.01"
                value={objL}
                onChange={(e) => setObjL(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
              />
            </label>
            <label className="block text-xs">
              Width (m)
              <input
                type="number"
                step="0.01"
                value={objW}
                onChange={(e) => setObjW(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
              />
            </label>
            <label className="block text-xs">
              Height (m)
              <input
                type="number"
                step="0.01"
                value={objH}
                onChange={(e) => setObjH(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
              />
            </label>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <h3 className="text-xs font-semibold uppercase text-slate-500">Allocated Space (m)</h3>
            <label className="block text-xs">
              Length (m)
              <input
                type="number"
                step="0.01"
                value={spaceL}
                onChange={(e) => setSpaceL(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
              />
            </label>
            <label className="block text-xs">
              Width (m)
              <input
                type="number"
                step="0.01"
                value={spaceW}
                onChange={(e) => setSpaceW(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
              />
            </label>
            <label className="block text-xs">
              Height (m)
              <input
                type="number"
                step="0.01"
                value={spaceH}
                onChange={(e) => setSpaceH(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
              />
            </label>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase text-slate-500">Doorway & Clearance</h3>
              <label className="inline-flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={includeDoor}
                  onChange={(e) => setIncludeDoor(e.target.checked)}
                />
                Check Door
              </label>
            </div>
            {includeDoor && (
              <>
                <label className="block text-xs">
                  Door Width (m)
                  <input
                    type="number"
                    step="0.01"
                    value={doorW}
                    onChange={(e) => setDoorW(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
                  />
                </label>
                <label className="block text-xs">
                  Door Height (m)
                  <input
                    type="number"
                    step="0.01"
                    value={doorH}
                    onChange={(e) => setDoorH(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
                  />
                </label>
              </>
            )}
            <label className="block text-xs">
              Required Clearance (cm)
              <input
                type="number"
                step="0.5"
                min="0"
                value={clearanceCm}
                onChange={(e) => setClearanceCm(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 font-mono-tabular"
              />
            </label>
            <div className="flex flex-col gap-1 pt-1 text-xs">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={allowRotation}
                  onChange={(e) => setAllowRotation(e.target.checked)}
                />
                Permit 90° horizontal rotation in space
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={allowTilting}
                  onChange={(e) => setAllowTilting(e.target.checked)}
                />
                Permit tilting through doorway
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Verdict */}
      <div className={`rounded-xl border p-5 space-y-2 ${verdictBadge.cls}`}>
        <div className="flex items-center gap-2 text-base font-semibold">
          <VerdictIcon className="h-5 w-5" />
          <span>{verdictBadge.label}</span>
          {result.minMarginMeters !== null && (
            <span className="ml-auto text-xs font-mono-tabular">
              Min Margin: {formatLength(result.minMarginMeters, unit)}
            </span>
          )}
        </div>
        <p className="text-sm">{result.summary}</p>
        {result.bestDoorwayNote && <p className="text-xs opacity-90">{result.bestDoorwayNote}</p>}
        <ul className="list-disc pl-5 text-xs opacity-80 space-y-1 pt-2">
          {result.caveats.map((c, idx) => (
            <li key={idx}>{c}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
