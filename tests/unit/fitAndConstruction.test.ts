import { describe, expect, it } from 'vitest';
import { evaluateSmartFit } from '../../src/engines/geometry/fitChecker';
import {
  estimateFlooring,
  estimatePaint,
  estimateTiles,
  estimateWallpaper,
  formatCurrency,
} from '../../src/engines/geometry/construction';

describe('smart fit checker and construction estimators', () => {
  it('evaluates fit checker verdicts accurately', () => {
    const fits = evaluateSmartFit({
      objectDims: { length: 0.8, width: 0.7, height: 1.75 },
      spaceDims: { length: 1.0, width: 0.9, height: 2.0 },
      doorwayDims: { width: 0.88, height: 2.05 },
      requiredClearanceMeters: 0.02,
    });
    expect(fits.verdict).toBe('likely_fits');

    const tight = evaluateSmartFit({
      objectDims: { length: 0.88, width: 0.7, height: 1.75 },
      spaceDims: { length: 0.91, width: 0.9, height: 2.0 },
      requiredClearanceMeters: 0.02,
    });
    expect(tight.verdict).toBe('tight_clearance');

    const noDoor = evaluateSmartFit({
      objectDims: { length: 0.95, width: 0.95, height: 1.8 },
      spaceDims: { length: 1.2, width: 1.2, height: 2.1 },
      doorwayDims: { width: 0.8, height: 2.0 },
      requiredClearanceMeters: 0.02,
    });
    expect(noDoor.verdict).toBe('does_not_fit');

    const missing = evaluateSmartFit({
      objectDims: { length: 0, width: 0.5, height: 1 },
      spaceDims: { length: 1, width: 1, height: 2 },
      requiredClearanceMeters: 0.02,
    });
    expect(missing.verdict).toBe('insufficient_information');
  });

  it('computes tile, paint, flooring, and wallpaper estimates accurately', () => {
    const tiles = estimateTiles({
      floorAreaSqMeters: 18,
      tileLengthMeters: 0.6,
      tileWidthMeters: 0.6,
      wastagePercent: 10,
      pricePerTile: 100,
      labourCostPerSqMeter: 200,
    });
    expect(tiles.netTiles).toBe(50);
    expect(tiles.totalTiles).toBe(55);
    expect(tiles.totalCost).toBe(5500 + 3600);

    const paint = estimatePaint({
      wallLengthMeters: 10,
      wallHeightMeters: 3,
      openingAreaSqMeters: 4,
      coats: 2,
      coverageSqMetersPerLitre: 13,
      pricePerLitre: 500,
      labourCostPerSqMeter: 100,
    });
    expect(paint.paintableAreaSqMeters).toBe(26);
    expect(paint.litresRequired).toBeCloseTo(4, 6);
    expect(paint.totalCost).toBeCloseTo(2000 + 2600, 6);

    const flooring = estimateFlooring({
      areaSqMeters: 20,
      packCoverageSqMeters: 2.5,
      wastagePercent: 10,
      pricePerPack: 2000,
      installationPerSqMeter: 150,
    });
    expect(flooring.packsRequired).toBe(9);

    const wp = estimateWallpaper({
      wallWidthMeters: 4,
      wallHeightMeters: 2.5,
      openingAreaSqMeters: 0,
      rollWidthMeters: 0.5,
      rollLengthMeters: 10,
      patternRepeatMeters: 0,
      wastagePercent: 0,
      pricePerRoll: 1200,
    });
    expect(wp.usableStripsPerRoll).toBe(4);
    expect(wp.rollsRequired).toBe(2);

    expect(formatCurrency(1500, 'INR')).toContain('1,500');
  });

  it('rejects non-finite inputs and handles 100% opening coverage in wallpaper estimate', () => {
    expect(() =>
      estimateTiles({
        floorAreaSqMeters: Number.NaN,
        tileLengthMeters: 0.6,
        tileWidthMeters: 0.6,
        wastagePercent: 10,
        pricePerTile: 100,
        labourCostPerSqMeter: 200,
      }),
    ).toThrow(RangeError);

    expect(() =>
      estimatePaint({
        wallLengthMeters: 4,
        wallHeightMeters: 3,
        openingAreaSqMeters: Number.POSITIVE_INFINITY,
        coats: 2,
        coverageSqMetersPerLitre: 12,
        pricePerLitre: 500,
        labourCostPerSqMeter: 100,
      }),
    ).toThrow(RangeError);

    const zeroNetWallpaper = estimateWallpaper({
      wallWidthMeters: 4,
      wallHeightMeters: 2.5,
      openingAreaSqMeters: 12,
      rollWidthMeters: 0.5,
      rollLengthMeters: 10,
      patternRepeatMeters: 0,
      wastagePercent: 10,
      pricePerRoll: 1200,
    });
    expect(zeroNetWallpaper.netWallAreaSqMeters).toBe(0);
    expect(zeroNetWallpaper.stripsNeeded).toBe(0);
    expect(zeroNetWallpaper.rollsRequired).toBe(0);
    expect(zeroNetWallpaper.totalCost).toBe(0);
  });
});
