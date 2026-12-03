import React from 'react';
import type { LengthUnit } from '../types/measurement';

const UNITS: LengthUnit[] = ['mm', 'cm', 'm', 'in', 'ft', 'ft-in', 'yd'];

interface UnitSelectorProps {
  value: LengthUnit;
  onChange: (unit: LengthUnit) => void;
  compact?: boolean;
}

export const UnitSelector: React.FC<UnitSelectorProps> = ({ value, onChange, compact = false }) => {
  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-0.5">
      <label className="sr-only" htmlFor="unit-select">
        Measurement unit
      </label>
      <select
        id="unit-select"
        aria-label="Measurement unit"
        value={value}
        onChange={(e) => onChange(e.target.value as LengthUnit)}
        className={`bg-transparent font-medium text-slate-800 dark:text-slate-100 focus:outline-none ${
          compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-sm'
        }`}
      >
        {UNITS.map((u) => (
          <option key={u} value={u} className="bg-white dark:bg-slate-900">
            {u === 'ft-in' ? 'ft + in' : u}
          </option>
        ))}
      </select>
    </div>
  );
};
