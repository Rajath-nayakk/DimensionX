import type { Point2D } from '../../types/measurement';

export interface ReferencePreset {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  description: string;
  privacyNote?: string;
}

export const REFERENCE_PRESETS: ReferencePreset[] = [
  {
    id: 'a4-paper',
    name: 'Standard A4 Paper',
    widthMm: 210,
    heightMm: 297,
    description: 'ISO 216 A4 sheet (210 × 297 mm) placed flat beside the target.',
  },
  {
    id: 'id1-card',
    name: 'Blank ID-1 Card',
    widthMm: 85.6,
    heightMm: 53.98,
    description: 'Standard ISO/IEC 7810 ID-1 card size (85.60 × 53.98 mm).',
    privacyNote: 'Use a blank loyalty/access card or cover sensitive numbers—never expose payment details.',
  },
  {
    id: 'calibration-square',
    name: 'Printable 100×100 mm Marker',
    widthMm: 100,
    heightMm: 100,
    description: 'DimensionX printable calibration square verified at 100% print scale.',
  },
  {
    id: 'ruler-15cm',
    name: '15 cm / 150 mm Ruler Strip',
    widthMm: 150,
    heightMm: 30,
    description: 'Standard 150 × 30 mm flat school/drafting ruler.',
  },
  {
    id: 'custom',
    name: 'Custom Flat Reference',
    widthMm: 100,
    heightMm: 100,
    description: 'Enter exact measured width and height of any flat rectangular reference.',
  },
];

/**
 * Solves A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i]!]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(a[col]![col]!);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(a[row]![col]!);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }
    if (maxVal < 1e-12) {
      throw new RangeError('Singular point configuration: corners cannot be collinear');
    }
    if (pivotRow !== col) {
      const tmp = a[col]!;
      a[col] = a[pivotRow]!;
      a[pivotRow] = tmp;
    }

    const pivot = a[col]![col]!;
    for (let row = col + 1; row < n; row++) {
      const factor = a[row]![col]! / pivot;
      for (let j = col; j <= n; j++) {
        a[row]![j] = a[row]![j]! - factor * a[col]![j]!;
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = a[row]![n]!;
    for (let col = row + 1; col < n; col++) {
      sum -= a[row]![col]! * x[col]!;
    }
    x[row] = sum / a[row]![row]!;
  }
  return x;
}

/**
 * Computes a 3x3 planar projective homography matrix H (9 elements, row-major)
 * mapping 4 source points (e.g. image pixels) to 4 destination points (e.g. metric plane coords).
 */
export function computeHomography(src: Point2D[], dst: Point2D[]): number[] {
  if (src.length !== 4 || dst.length !== 4) {
    throw new RangeError('Homography requires exactly 4 source and 4 destination points');
  }
  for (let i = 0; i < 4; i++) {
    const s = src[i]!;
    const d = dst[i]!;
    if (
      !Number.isFinite(s.x) ||
      !Number.isFinite(s.y) ||
      !Number.isFinite(d.x) ||
      !Number.isFinite(d.y)
    ) {
      throw new RangeError('Homography coordinates must be finite numbers');
    }
  }

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i]!;
    const { x: u, y: v } = dst[i]!;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solveLinearSystem(A, b);
  return [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!, 1];
}

/**
 * Applies a 3x3 homography matrix H to a 2D point.
 */
export function applyHomography(H: number[], pt: Point2D): Point2D {
  if (H.length !== 9) {
    throw new RangeError('Homography matrix must have 9 elements');
  }
  const denom = H[6]! * pt.x + H[7]! * pt.y + H[8]!;
  if (Math.abs(denom) < 1e-12) {
    throw new RangeError('Point projects to infinity under homography');
  }
  return {
    x: (H[0]! * pt.x + H[1]! * pt.y + H[2]!) / denom,
    y: (H[3]! * pt.x + H[4]! * pt.y + H[5]!) / denom,
  };
}

/**
 * Computes the physical distance in metres between two image pixel coordinates
 * using a homography H that maps image pixels -> metric plane coordinates (in metres).
 */
export function measureMetricDistanceWithHomography(
  H: number[],
  p1Pixel: Point2D,
  p2Pixel: Point2D,
): number {
  const m1 = applyHomography(H, p1Pixel);
  const m2 = applyHomography(H, p2Pixel);
  return Math.hypot(m2.x - m1.x, m2.y - m1.y);
}

/**
 * Orders 4 arbitrary quad corners clockwise starting from top-left:
 * [topLeft, topRight, bottomRight, bottomLeft].
 */
export function orderQuadCorners(corners: Point2D[]): [Point2D, Point2D, Point2D, Point2D] {
  if (corners.length !== 4) {
    throw new RangeError('Expected exactly 4 corners');
  }
  const bySum = [...corners].sort((a, b) => a.x + a.y - (b.x + b.y));
  const topLeft = bySum[0]!;
  const bottomRight = bySum[3]!;
  const remaining = [bySum[1]!, bySum[2]!];
  remaining.sort((a, b) => a.y - a.x - (b.y - b.x));
  const topRight = remaining[0]!;
  const bottomLeft = remaining[1]!;
  return [topLeft, topRight, bottomRight, bottomLeft];
}

/**
 * Estimates perspective distortion severity (0 = fronto-parallel, > 0.35 = steep angle warning)
 * based on side-length ratio asymmetry of the selected quadrilateral.
 */
export function estimatePerspectiveSkew(orderedQuad: [Point2D, Point2D, Point2D, Point2D]): number {
  const [tl, tr, br, bl] = orderedQuad;
  const top = Math.hypot(tr.x - tl.x, tr.y - tl.y);
  const bottom = Math.hypot(br.x - bl.x, br.y - bl.y);
  const left = Math.hypot(bl.x - tl.x, bl.y - tl.y);
  const right = Math.hypot(br.x - tr.x, br.y - tr.y);

  const horizSkew = Math.abs(top - bottom) / Math.max(top, bottom, 1);
  const vertSkew = Math.abs(left - right) / Math.max(left, right, 1);
  return Math.max(horizSkew, vertSkew);
}

/**
 * Rectifies a quad from source ImageData onto a target output buffer using inverse homography + bilinear sampling.
 */
export function rectifyQuadImageData(
  src: ImageData,
  srcCorners: [Point2D, Point2D, Point2D, Point2D],
  dstWidth: number,
  dstHeight: number,
): ImageData {
  if (!Number.isInteger(dstWidth) || !Number.isInteger(dstHeight) || dstWidth < 2 || dstHeight < 2) {
    throw new RangeError('Rectified output dimensions must be integers >= 2');
  }
  const dstCorners: Point2D[] = [
    { x: 0, y: 0 },
    { x: dstWidth - 1, y: 0 },
    { x: dstWidth - 1, y: dstHeight - 1 },
    { x: 0, y: dstHeight - 1 },
  ];
  // Map destination pixel -> source pixel directly so we can sample cleanly
  const Hinv = computeHomography(dstCorners, srcCorners);
  const out = new ImageData(dstWidth, dstHeight);
  const sData = src.data;
  const dData = out.data;

  for (let y = 0; y < dstHeight; y++) {
    for (let x = 0; x < dstWidth; x++) {
      const denom = Hinv[6]! * x + Hinv[7]! * y + Hinv[8]!;
      const sx = (Hinv[0]! * x + Hinv[1]! * y + Hinv[2]!) / denom;
      const sy = (Hinv[3]! * x + Hinv[4]! * y + Hinv[5]!) / denom;

      const idx = (y * dstWidth + x) * 4;
      if (sx < 0 || sy < 0 || sx >= src.width - 1 || sy >= src.height - 1) {
        dData[idx + 3] = 255;
        continue;
      }

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;

      const i00 = (y0 * src.width + x0) * 4;
      const i10 = (y0 * src.width + (x0 + 1)) * 4;
      const i01 = ((y0 + 1) * src.width + x0) * 4;
      const i11 = ((y0 + 1) * src.width + (x0 + 1)) * 4;

      for (let c = 0; c < 3; c++) {
        const v =
          sData[i00 + c]! * (1 - fx) * (1 - fy) +
          sData[i10 + c]! * fx * (1 - fy) +
          sData[i01 + c]! * (1 - fx) * fy +
          sData[i11 + c]! * fx * fy;
        dData[idx + c] = Math.round(v);
      }
      dData[idx + 3] = 255;
    }
  }

  return out;
}
