import { describe, expect, it } from 'vitest';
import {
  formatArea,
  formatLength,
  formatVolume,
  metersToUnit,
  unitToMeters,
} from '../../src/engines/geometry/units';
import { PoseStabilityTracker } from '../../src/engines/tracking/stabilizer';

describe('units conversion & formatting', () => {
  it('converts bidirectionally across metric and imperial units', () => {
    expect(unitToMeters(metersToUnit(1.5, 'cm'), 'cm')).toBeCloseTo(1.5, 6);
    expect(unitToMeters(metersToUnit(2, 'in'), 'in')).toBeCloseTo(2, 6);
    expect(unitToMeters(metersToUnit(3, 'ft'), 'ft')).toBeCloseTo(3, 6);
    expect(unitToMeters(metersToUnit(1.2, 'yd'), 'yd')).toBeCloseTo(1.2, 6);
  });

  it('rejects non-finite conversion inputs', () => {
    expect(() => metersToUnit(Number.NaN, 'm')).toThrow(RangeError);
    expect(() => unitToMeters(Number.POSITIVE_INFINITY, 'cm')).toThrow(RangeError);
  });

  it('handles ft-in inch carry-over and avoids negative zero formatting', () => {
    expect(formatLength(0.3048, 'ft-in', 1)).toBe(`1' 0.0"`);
    expect(formatLength(0.304, 'ft-in', 1)).toBe(`1' 0.0"`);
    expect(formatLength(-0.0001, 'ft-in', 1)).toBe(`0' 0.0"`);
    expect(formatArea(2.5, 'm')).toBe('2.500 m²');
    expect(formatVolume(0.01, 'cm')).toBe('10000.0 cm³ (10.00 L)');
  });
});

describe('PoseStabilityTracker robustness', () => {
  it('ignores non-finite timestamps and coordinates without poisoning stability score', () => {
    const tracker = new PoseStabilityTracker();
    tracker.recordPose({ x: 0, y: 0, z: 0 }, 1000);
    tracker.recordPose({ x: 0.01, y: 0, z: 0 }, 1100);
    const corrupted = tracker.recordPose({ x: Number.NaN, y: 0, z: 0 }, 1200);
    expect(Number.isFinite(corrupted.speedMps)).toBe(true);
    expect(Number.isFinite(corrupted.stabilityScore)).toBe(true);

    const badTime = tracker.recordPose({ x: 0.02, y: 0, z: 0 }, Number.POSITIVE_INFINITY);
    expect(Number.isFinite(badTime.stabilityScore)).toBe(true);
  });
});
