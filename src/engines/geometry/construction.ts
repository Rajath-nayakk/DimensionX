export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  if (!Number.isFinite(amount)) return '—';
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export interface TileEstimateInput {
  floorAreaSqMeters: number;
  tileLengthMeters: number;
  tileWidthMeters: number;
  wastagePercent: number;
  pricePerTile: number;
  labourCostPerSqMeter: number;
}

export interface TileEstimateResult {
  netTiles: number;
  wastageTiles: number;
  totalTiles: number;
  materialCost: number;
  labourCost: number;
  totalCost: number;
}

export function estimateTiles(input: TileEstimateInput): TileEstimateResult {
  if (
    input.floorAreaSqMeters <= 0 ||
    input.tileLengthMeters <= 0 ||
    input.tileWidthMeters <= 0 ||
    input.wastagePercent < 0
  ) {
    throw new RangeError('Tile dimensions and floor area must be positive; wastage must be >= 0');
  }
  const singleTileArea = input.tileLengthMeters * input.tileWidthMeters;
  const netExact = input.floorAreaSqMeters / singleTileArea;
  const netTiles = Math.ceil(netExact - 1e-9);
  const totalTiles = Math.ceil(netExact * (1 + input.wastagePercent / 100) - 1e-9);
  const wastageTiles = Math.max(0, totalTiles - netTiles);
  const materialCost = totalTiles * Math.max(0, input.pricePerTile);
  const labourCost = input.floorAreaSqMeters * Math.max(0, input.labourCostPerSqMeter);
  return {
    netTiles,
    wastageTiles,
    totalTiles,
    materialCost,
    labourCost,
    totalCost: materialCost + labourCost,
  };
}

export interface PaintEstimateInput {
  wallLengthMeters: number;
  wallHeightMeters: number;
  openingAreaSqMeters: number; // Doors + windows subtracted
  coats: number;
  coverageSqMetersPerLitre: number;
  pricePerLitre: number;
  labourCostPerSqMeter: number;
}

export interface PaintEstimateResult {
  grossWallAreaSqMeters: number;
  paintableAreaSqMeters: number;
  litresRequired: number;
  materialCost: number;
  labourCost: number;
  totalCost: number;
}

export function estimatePaint(input: PaintEstimateInput): PaintEstimateResult {
  if (
    input.wallLengthMeters <= 0 ||
    input.wallHeightMeters <= 0 ||
    input.coats <= 0 ||
    input.coverageSqMetersPerLitre <= 0 ||
    input.openingAreaSqMeters < 0
  ) {
    throw new RangeError('Wall dimensions, coats, and coverage must be positive');
  }
  const grossWallAreaSqMeters = input.wallLengthMeters * input.wallHeightMeters;
  const paintableAreaSqMeters = Math.max(0, grossWallAreaSqMeters - input.openingAreaSqMeters);
  const litresRequired =
    (paintableAreaSqMeters * input.coats) / input.coverageSqMetersPerLitre;
  const materialCost = litresRequired * Math.max(0, input.pricePerLitre);
  const labourCost = paintableAreaSqMeters * Math.max(0, input.labourCostPerSqMeter);
  return {
    grossWallAreaSqMeters,
    paintableAreaSqMeters,
    litresRequired,
    materialCost,
    labourCost,
    totalCost: materialCost + labourCost,
  };
}

export interface FlooringEstimateInput {
  areaSqMeters: number;
  packCoverageSqMeters: number;
  wastagePercent: number;
  pricePerPack: number;
  installationPerSqMeter: number;
}

export interface FlooringEstimateResult {
  effectiveAreaSqMeters: number;
  packsRequired: number;
  materialCost: number;
  installationCost: number;
  totalCost: number;
}

export function estimateFlooring(input: FlooringEstimateInput): FlooringEstimateResult {
  if (input.areaSqMeters <= 0 || input.packCoverageSqMeters <= 0 || input.wastagePercent < 0) {
    throw new RangeError('Flooring area and pack coverage must be positive');
  }
  const effectiveAreaSqMeters = input.areaSqMeters * (1 + input.wastagePercent / 100);
  const packsRequired = Math.ceil(effectiveAreaSqMeters / input.packCoverageSqMeters - 1e-9);
  const materialCost = packsRequired * Math.max(0, input.pricePerPack);
  const installationCost = input.areaSqMeters * Math.max(0, input.installationPerSqMeter);
  return {
    effectiveAreaSqMeters,
    packsRequired,
    materialCost,
    installationCost,
    totalCost: materialCost + installationCost,
  };
}

export interface WallpaperEstimateInput {
  wallWidthMeters: number;
  wallHeightMeters: number;
  openingAreaSqMeters: number;
  rollWidthMeters: number;
  rollLengthMeters: number;
  patternRepeatMeters: number;
  wastagePercent: number;
  pricePerRoll: number;
}

export interface WallpaperEstimateResult {
  netWallAreaSqMeters: number;
  stripsNeeded: number;
  usableStripsPerRoll: number;
  rollsRequired: number;
  totalCost: number;
}

export function estimateWallpaper(input: WallpaperEstimateInput): WallpaperEstimateResult {
  if (
    input.wallWidthMeters <= 0 ||
    input.wallHeightMeters <= 0 ||
    input.rollWidthMeters <= 0 ||
    input.rollLengthMeters <= 0 ||
    input.patternRepeatMeters < 0 ||
    input.wastagePercent < 0 ||
    input.openingAreaSqMeters < 0
  ) {
    throw new RangeError('Wallpaper wall and roll dimensions must be positive');
  }
  const grossArea = input.wallWidthMeters * input.wallHeightMeters;
  const netWallAreaSqMeters = Math.max(0, grossArea - input.openingAreaSqMeters);
  const dropLength = input.wallHeightMeters + input.patternRepeatMeters;
  const usableStripsPerRoll = Math.floor(input.rollLengthMeters / dropLength);
  if (usableStripsPerRoll < 1) {
    throw new RangeError('Roll length is shorter than wall height plus pattern repeat');
  }
  const effectiveWallWidth = input.wallWidthMeters * (netWallAreaSqMeters / Math.max(1e-9, grossArea));
  const stripsNeeded = Math.ceil(
    (effectiveWallWidth / input.rollWidthMeters) * (1 + input.wastagePercent / 100) - 1e-9,
  );
  const rollsRequired = Math.max(1, Math.ceil(stripsNeeded / usableStripsPerRoll - 1e-9));
  return {
    netWallAreaSqMeters,
    stripsNeeded,
    usableStripsPerRoll,
    rollsRequired,
    totalCost: rollsRequired * Math.max(0, input.pricePerRoll),
  };
}
