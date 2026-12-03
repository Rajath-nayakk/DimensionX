export type FitVerdict =
  | 'likely_fits'
  | 'tight_clearance'
  | 'does_not_fit'
  | 'insufficient_information';

export interface FitDimensions3D {
  length: number;
  width: number;
  height: number;
}

export interface DoorwayDimensions {
  width: number;
  height: number;
}

export interface FitCheckInput {
  objectDims: Partial<FitDimensions3D>;
  spaceDims: Partial<FitDimensions3D>;
  doorwayDims?: Partial<DoorwayDimensions>;
  requiredClearanceMeters: number;
  allowTiltingInDoorway?: boolean;
  allowRotationInSpace?: boolean;
}

export interface FitOrientationResult {
  label: string;
  lengthMargin: number;
  widthMargin: number;
  heightMargin: number;
  minMargin: number;
  fits: boolean;
}

export interface FitCheckResult {
  verdict: FitVerdict;
  summary: string;
  spaceFits: boolean;
  doorwayFits: boolean | null;
  bestSpaceOrientation: FitOrientationResult | null;
  bestDoorwayNote: string | null;
  minMarginMeters: number | null;
  caveats: string[];
}

function isValidPositive(val: number | undefined): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

function evaluateBoxOrientations(
  obj: FitDimensions3D,
  target: FitDimensions3D,
  clearance: number,
  allowRotation: boolean,
): FitOrientationResult[] {
  const candidates: Array<{ label: string; dims: [number, number, number] }> = [
    { label: 'Default orientation (L × W × H)', dims: [obj.length, obj.width, obj.height] },
  ];

  if (allowRotation) {
    candidates.push({
      label: 'Rotated 90° horizontally (W × L × H)',
      dims: [obj.width, obj.length, obj.height],
    });
  }

  return candidates.map((c) => {
    const [ol, ow, oh] = c.dims;
    const lengthMargin = target.length - (ol + clearance);
    const widthMargin = target.width - (ow + clearance);
    const heightMargin = target.height - (oh + clearance);
    const minMargin = Math.min(lengthMargin, widthMargin, heightMargin);
    return {
      label: c.label,
      lengthMargin,
      widthMargin,
      heightMargin,
      minMargin,
      fits: minMargin >= 0,
    };
  });
}

function checkDoorwayPassage(
  obj: FitDimensions3D,
  door: DoorwayDimensions,
  clearance: number,
  allowTilting: boolean,
): { fits: boolean; minMargin: number; note: string } {
  const sortedObj = [obj.length, obj.width, obj.height].sort((a, b) => a - b);
  const uprightPairs: Array<{ w: number; h: number; desc: string }> = [
    { w: obj.width, h: obj.height, desc: 'Width × Height upright' },
    { w: obj.length, h: obj.height, desc: 'Length × Height upright (turned sideways)' },
  ];

  if (allowTilting) {
    // Smallest two dimensions can pass through doorway if object can be tilted/angled safely
    uprightPairs.push({
      w: sortedObj[0]!,
      h: sortedObj[1]!,
      desc: 'Smallest two axes (tilted/angled passage)',
    });
  }

  let bestMargin = -Infinity;
  let bestDesc = '';
  for (const p of uprightPairs) {
    const mW = door.width - (p.w + clearance);
    const mH = door.height - (p.h + clearance);
    // Also check rotated 90 degrees within doorway plane if tilting allowed
    const m1 = Math.min(mW, mH);
    if (m1 > bestMargin) {
      bestMargin = m1;
      bestDesc = p.desc;
    }
    if (allowTilting) {
      const mRot = Math.min(door.width - (p.h + clearance), door.height - (p.w + clearance));
      if (mRot > bestMargin) {
        bestMargin = mRot;
        bestDesc = `${p.desc} rotated`;
      }
    }
  }

  return {
    fits: bestMargin >= 0,
    minMargin: bestMargin,
    note:
      bestMargin >= 0
        ? `Doorway cross-section passes (${bestDesc}; min margin ${(bestMargin * 100).toFixed(1)} cm).`
        : `Doorway opening is narrower/shorter than required cross-section (shortfall ${(Math.abs(bestMargin) * 100).toFixed(1)} cm).`,
  };
}

/**
 * Evaluates whether a 3D rectangular object fits within an allocated space and optional doorway.
 */
export function evaluateSmartFit(input: FitCheckInput): FitCheckResult {
  const caveats = [
    'Simple bounding-box comparison does not guarantee navigation around tight corridor turns, stairwells, or protruding handles/hinges.',
    'Verify diagonal swing clearance manually if passing through narrow hallways before moving heavy items.',
  ];

  const { objectDims, spaceDims, doorwayDims } = input;
  const clearance = Math.max(0, Number.isFinite(input.requiredClearanceMeters) ? input.requiredClearanceMeters : 0);

  if (
    !isValidPositive(objectDims.length) ||
    !isValidPositive(objectDims.width) ||
    !isValidPositive(objectDims.height) ||
    !isValidPositive(spaceDims.length) ||
    !isValidPositive(spaceDims.width) ||
    !isValidPositive(spaceDims.height)
  ) {
    return {
      verdict: 'insufficient_information',
      summary: 'Enter positive length, width, and height for both the object and target space.',
      spaceFits: false,
      doorwayFits: null,
      bestSpaceOrientation: null,
      bestDoorwayNote: null,
      minMarginMeters: null,
      caveats,
    };
  }

  const fullObj: FitDimensions3D = {
    length: objectDims.length,
    width: objectDims.width,
    height: objectDims.height,
  };
  const fullSpace: FitDimensions3D = {
    length: spaceDims.length,
    width: spaceDims.width,
    height: spaceDims.height,
  };

  const orientations = evaluateBoxOrientations(
    fullObj,
    fullSpace,
    clearance,
    input.allowRotationInSpace ?? true,
  );
  orientations.sort((a, b) => b.minMargin - a.minMargin);
  const bestSpace = orientations[0]!;

  let doorwayFits: boolean | null = null;
  let doorwayMargin = Infinity;
  let bestDoorwayNote: string | null = null;

  if (doorwayDims && (doorwayDims.width !== undefined || doorwayDims.height !== undefined)) {
    if (!isValidPositive(doorwayDims.width) || !isValidPositive(doorwayDims.height)) {
      return {
        verdict: 'insufficient_information',
        summary: 'Provide both doorway width and height, or clear doorway fields.',
        spaceFits: bestSpace.fits,
        doorwayFits: null,
        bestSpaceOrientation: bestSpace,
        bestDoorwayNote: null,
        minMarginMeters: bestSpace.minMargin,
        caveats,
      };
    }
    const doorCheck = checkDoorwayPassage(
      fullObj,
      { width: doorwayDims.width, height: doorwayDims.height },
      clearance,
      input.allowTiltingInDoorway ?? true,
    );
    doorwayFits = doorCheck.fits;
    doorwayMargin = doorCheck.minMargin;
    bestDoorwayNote = doorCheck.note;
  }

  const effectiveMargin = Math.min(bestSpace.minMargin, doorwayMargin);
  const overallFits = bestSpace.fits && (doorwayFits === null || doorwayFits);
  const tightThresholdMeters = 0.025; // <= 2.5 cm beyond requested clearance

  let verdict: FitVerdict;
  let summary: string;

  if (!overallFits) {
    verdict = 'does_not_fit';
    summary = !bestSpace.fits
      ? `Object exceeds target space by ${(Math.abs(bestSpace.minMargin) * 100).toFixed(1)} cm after clearance.`
      : `Fits target space, but doorway passage is short by ${(Math.abs(doorwayMargin) * 100).toFixed(1)} cm.`;
  } else if (effectiveMargin <= tightThresholdMeters) {
    verdict = 'tight_clearance';
    summary = `Tight clearance: minimum spare margin is only ${(effectiveMargin * 100).toFixed(1)} cm (${bestSpace.label}).`;
  } else {
    verdict = 'likely_fits';
    summary = `Likely fits with at least ${(effectiveMargin * 100).toFixed(1)} cm spare margin (${bestSpace.label}).`;
  }

  return {
    verdict,
    summary,
    spaceFits: bestSpace.fits,
    doorwayFits,
    bestSpaceOrientation: bestSpace,
    bestDoorwayNote,
    minMarginMeters: effectiveMargin,
    caveats,
  };
}
