import React, { useMemo, useState } from 'react';
import { Calculator, Save } from 'lucide-react';
import {
  circleArea,
  circleCircumference,
  coneVolume,
  cuboidVolume,
  cylinderVolume,
  rectangleArea,
  sphereVolume,
  triangleAreaFromSides,
} from '../../engines/geometry/spatialMath';
import { formatArea, formatLength, formatVolume } from '../../engines/geometry/units';
import { useAppContext } from '../../app/AppContext';
import { saveMeasurementRecord } from '../../database/db';

type ShapeMode = 'rectangle' | 'triangle' | 'circle' | 'cuboid' | 'cylinder' | 'sphere' | 'cone';

export const CalculatorsView: React.FC<{ onSaved?: (msg: string) => void }> = ({ onSaved }) => {
  const { unit } = useAppContext();
  const [shape, setShape] = useState<ShapeMode>('rectangle');
  const [a, setA] = useState(2.5);
  const [b, setB] = useState(1.8);
  const [c, setC] = useState(2.2);

  const computed = useMemo(() => {
    try {
      switch (shape) {
        case 'rectangle': {
          const area = rectangleArea(a, b);
          return {
            isValid: true,
            primaryLabel: 'Area',
            primaryText: formatArea(area, unit),
            secondaryText: `Perimeter: ${formatLength(2 * (a + b), unit)}`,
            areaSqMeters: area,
            volumeCuMeters: undefined,
          };
        }
        case 'triangle': {
          const area = triangleAreaFromSides(a, b, c);
          return {
            isValid: true,
            primaryLabel: 'Triangle Area (Heron)',
            primaryText: formatArea(area, unit),
            secondaryText: `Perimeter: ${formatLength(a + b + c, unit)}`,
            areaSqMeters: area,
            volumeCuMeters: undefined,
          };
        }
        case 'circle': {
          const area = circleArea(a);
          const circ = circleCircumference(a);
          return {
            isValid: true,
            primaryLabel: 'Circle Area',
            primaryText: formatArea(area, unit),
            secondaryText: `Circumference: ${formatLength(circ, unit)} · Diameter: ${formatLength(a * 2, unit)}`,
            areaSqMeters: area,
            volumeCuMeters: undefined,
          };
        }
        case 'cuboid': {
          const vol = cuboidVolume(a, b, c);
          return {
            isValid: true,
            primaryLabel: 'Cuboid Volume (Calculated Approximation)',
            primaryText: formatVolume(vol, unit),
            secondaryText: `Surface Area: ${formatArea(2 * (a * b + b * c + a * c), unit)}`,
            areaSqMeters: undefined,
            volumeCuMeters: vol,
          };
        }
        case 'cylinder': {
          const vol = cylinderVolume(a, b);
          return {
            isValid: true,
            primaryLabel: 'Cylinder Volume (Calculated Approximation)',
            primaryText: formatVolume(vol, unit),
            secondaryText: `Base Area: ${formatArea(circleArea(a), unit)}`,
            areaSqMeters: circleArea(a),
            volumeCuMeters: vol,
          };
        }
        case 'sphere': {
          const vol = sphereVolume(a);
          return {
            isValid: true,
            primaryLabel: 'Sphere Volume (Calculated Approximation)',
            primaryText: formatVolume(vol, unit),
            secondaryText: `Surface Area: ${formatArea(4 * Math.PI * a * a, unit)}`,
            areaSqMeters: 4 * Math.PI * a * a,
            volumeCuMeters: vol,
          };
        }
        case 'cone': {
          const vol = coneVolume(a, b);
          return {
            isValid: true,
            primaryLabel: 'Cone Volume (Calculated Approximation)',
            primaryText: formatVolume(vol, unit),
            secondaryText: `Base Area: ${formatArea(circleArea(a), unit)}`,
            areaSqMeters: circleArea(a),
            volumeCuMeters: vol,
          };
        }
      }
    } catch (err) {
      return {
        isValid: false,
        primaryLabel: 'Validation Error',
        primaryText: err instanceof Error ? err.message : 'Invalid inputs',
        secondaryText: '',
        areaSqMeters: undefined,
        volumeCuMeters: undefined,
      };
    }
  }, [shape, a, b, c, unit]);

  const handleSave = async (): Promise<void> => {
    if (!computed.isValid) return;
    await saveMeasurementRecord({
      name: `${shape.charAt(0).toUpperCase() + shape.slice(1)} Calculation`,
      projectId: 'default-workspace',
      projectName: 'General Measurements',
      tool: computed.volumeCuMeters !== undefined ? 'volume' : 'area',
      mode: 'calculator',
      primaryValueMeters: a,
      secondaryValueMeters: b,
      tertiaryValueMeters: c,
      areaSqMeters: computed.areaSqMeters,
      volumeCuMeters: computed.volumeCuMeters,
      unit,
      notes: `Geometric formula calculation (${computed.primaryText}).`,
    });
    onSaved?.('Saved geometric calculation to history.');
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-4">
      <div>
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Calculator className="h-4 w-4 text-cyan-400" /> Geometric Area & Volume Calculators
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Exact geometric formulas from measured dimensions (clearly distinguished from full 3D mesh scans).
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['rectangle', 'triangle', 'circle', 'cuboid', 'cylinder', 'sphere', 'cone'] as ShapeMode[]).map(
          (s) => (
            <button
              key={s}
              type="button"
              onClick={() => setShape(s)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                shape === s
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-400'
                  : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              {s}
            </button>
          ),
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <label>
          {shape === 'circle' || shape === 'cylinder' || shape === 'sphere' || shape === 'cone'
            ? 'Radius (m)'
            : shape === 'triangle'
              ? 'Side A (m)'
              : 'Length (m)'}
          <input
            type="number"
            step="0.01"
            value={a}
            onChange={(e) => setA(Number(e.target.value))}
            className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono-tabular"
          />
        </label>

        {shape !== 'circle' && shape !== 'sphere' && (
          <label>
            {shape === 'triangle' ? 'Side B (m)' : shape === 'cylinder' || shape === 'cone' ? 'Height (m)' : 'Width (m)'}
            <input
              type="number"
              step="0.01"
              value={b}
              onChange={(e) => setB(Number(e.target.value))}
              className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono-tabular"
            />
          </label>
        )}

        {(shape === 'triangle' || shape === 'cuboid') && (
          <label>
            {shape === 'triangle' ? 'Side C (m)' : 'Height (m)'}
            <input
              type="number"
              step="0.01"
              value={c}
              onChange={(e) => setC(Number(e.target.value))}
              className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono-tabular"
            />
          </label>
        )}
      </div>

      <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-slate-400">{computed.primaryLabel}</div>
          <div className="text-2xl font-bold font-mono-tabular text-cyan-400">
            {computed.primaryText}
          </div>
          {computed.secondaryText && (
            <div className="text-xs text-slate-400 mt-0.5">{computed.secondaryText}</div>
          )}
        </div>
        <button
          type="button"
          disabled={!computed.isValid}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Save className="h-4 w-4" /> Save
        </button>
      </div>
    </div>
  );
};
