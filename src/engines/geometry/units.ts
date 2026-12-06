import type { LengthUnit } from '../../types/measurement';

const METERS_PER_UNIT: Record<Exclude<LengthUnit, 'ft-in'>, number> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
  in: 0.0254,
  ft: 0.3048,
  yd: 0.9144,
};

export const LENGTH_UNIT_LABELS: Record<LengthUnit, string> = {
  mm: 'Millimetres (mm)',
  cm: 'Centimetres (cm)',
  m: 'Metres (m)',
  in: 'Inches (in)',
  ft: 'Feet (ft)',
  'ft-in': 'Feet & Inches',
  yd: 'Yards (yd)',
};

/**
 * Convert a distance in metres to any target length unit.
 * For `ft-in`, returns decimal feet (use `formatLength` for formatted `X' Y.Z"`).
 */
export function metersToUnit(meters: number, unit: LengthUnit): number {
  if (!Number.isFinite(meters)) {
    throw new RangeError('meters must be a finite number');
  }
  if (unit === 'ft-in') {
    return meters / METERS_PER_UNIT.ft;
  }
  return meters / METERS_PER_UNIT[unit];
}

/**
 * Convert a numeric value in a given unit back into metres.
 */
export function unitToMeters(value: number, unit: Exclude<LengthUnit, 'ft-in'>): number {
  if (!Number.isFinite(value)) {
    throw new RangeError('value must be a finite number');
  }
  return value * METERS_PER_UNIT[unit];
}

/**
 * Format a metric distance (in metres) into a human-readable string in the chosen unit.
 */
export function formatLength(meters: number, unit: LengthUnit, precision?: number): string {
  if (!Number.isFinite(meters)) return '—';

  if (unit === 'ft-in') {
    const sign = meters < 0 ? '-' : '';
    const totalInches = Math.abs(meters) / METERS_PER_UNIT.in;
    let feet = Math.floor(totalInches / 12);
    let inches = totalInches - feet * 12;
    const dec = precision ?? 1;
    const roundedInches = Number(inches.toFixed(dec));
    if (roundedInches >= 12) {
      feet += 1;
      inches = 0;
    } else {
      inches = roundedInches;
    }
    const effectiveSign = feet === 0 && inches === 0 ? '' : sign;
    return `${effectiveSign}${feet}' ${inches.toFixed(dec)}"`;
  }

  const converted = metersToUnit(meters, unit);
  const defaultDecimals: Record<Exclude<LengthUnit, 'ft-in'>, number> = {
    mm: 1,
    cm: 2,
    m: 3,
    in: 2,
    ft: 2,
    yd: 3,
  };
  const d = precision ?? defaultDecimals[unit];
  return `${converted.toFixed(d)} ${unit}`;
}

/**
 * Format an area in square metres into an appropriate unit display.
 */
export function formatArea(sqMeters: number, unit: LengthUnit): string {
  if (!Number.isFinite(sqMeters)) return '—';
  switch (unit) {
    case 'mm':
      return `${(sqMeters * 1_000_000).toFixed(0)} mm²`;
    case 'cm':
      return `${(sqMeters * 10_000).toFixed(1)} cm²`;
    case 'in':
      return `${(sqMeters / (0.0254 * 0.0254)).toFixed(2)} in²`;
    case 'ft':
    case 'ft-in':
      return `${(sqMeters / (0.3048 * 0.3048)).toFixed(2)} ft²`;
    case 'yd':
      return `${(sqMeters / (0.9144 * 0.9144)).toFixed(3)} yd²`;
    case 'm':
    default:
      return `${sqMeters.toFixed(3)} m²`;
  }
}

/**
 * Format a volume in cubic metres into an appropriate unit display + litres.
 */
export function formatVolume(cuMeters: number, unit: LengthUnit): string {
  if (!Number.isFinite(cuMeters)) return '—';
  const litres = cuMeters * 1000;
  switch (unit) {
    case 'mm':
      return `${(cuMeters * 1e9).toFixed(0)} mm³`;
    case 'cm':
      return `${(cuMeters * 1e6).toFixed(1)} cm³ (${litres.toFixed(2)} L)`;
    case 'in':
      return `${(cuMeters / Math.pow(0.0254, 3)).toFixed(2)} in³`;
    case 'ft':
    case 'ft-in':
      return `${(cuMeters / Math.pow(0.3048, 3)).toFixed(3)} ft³`;
    case 'yd':
      return `${(cuMeters / Math.pow(0.9144, 3)).toFixed(4)} yd³`;
    case 'm':
    default:
      return `${cuMeters.toFixed(4)} m³ (${litres.toFixed(1)} L)`;
  }
}
