import type { Point2D } from '../../types/measurement';
import { orderQuadCorners } from './homography';

export interface DetectedQuad {
  corners: [Point2D, Point2D, Point2D, Point2D];
  edgeScore: number;
  widthRatio: number;
  heightRatio: number;
}

/**
 * Converts RGBA ImageData to single-channel grayscale luminance (0..255).
 */
export function toGrayscale(imageData: ImageData): Uint8ClampedArray {
  const { width, height, data } = imageData;
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    gray[p] = Math.round(0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!);
  }
  return gray;
}

/**
 * Computes Sobel gradient magnitudes on a grayscale image.
 */
export function computeSobelMagnitude(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
): Float32Array {
  const mag = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const tl = gray[idx - width - 1]!;
      const tc = gray[idx - width]!;
      const tr = gray[idx - width + 1]!;
      const ml = gray[idx - 1]!;
      const mr = gray[idx + 1]!;
      const bl = gray[idx + width - 1]!;
      const bc = gray[idx + width]!;
      const br = gray[idx + width + 1]!;

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      mag[idx] = Math.hypot(gx, gy);
    }
  }
  return mag;
}

/**
 * Generates an RGBA edge-visualization overlay highlighting strong structural edges.
 */
export function renderSobelOverlay(imageData: ImageData, threshold = 70): ImageData {
  const { width, height } = imageData;
  const gray = toGrayscale(imageData);
  const mag = computeSobelMagnitude(gray, width, height);
  const out = new ImageData(width, height);
  for (let i = 0; i < mag.length; i++) {
    const m = mag[i]!;
    const p = i * 4;
    if (m >= threshold) {
      const intensity = Math.min(255, Math.round((m / 400) * 255));
      out.data[p] = 34;
      out.data[p + 1] = Math.min(255, 160 + Math.round(intensity * 0.37));
      out.data[p + 2] = 238;
      out.data[p + 3] = 220;
    } else {
      out.data[p] = Math.round(gray[i]! * 0.45);
      out.data[p + 1] = Math.round(gray[i]! * 0.45);
      out.data[p + 2] = Math.round(gray[i]! * 0.48);
      out.data[p + 3] = 255;
    }
  }
  return out;
}

/**
 * Attempts to detect the prominent rectangular boundary (e.g. bright A4 paper or contrasting card)
 * inside a downsampled image using adaptive luminance + Sobel edge projection.
 * Returns null if no reliable high-contrast rectangle is found (caller falls back to manual corners).
 */
export function detectReferenceRectangle(imageData: ImageData): DetectedQuad | null {
  const { width, height } = imageData;
  if (width < 40 || height < 40) return null;

  const gray = toGrayscale(imageData);
  const mag = computeSobelMagnitude(gray, width, height);

  // Compute adaptive edge threshold at ~85th percentile of gradient magnitudes
  const sampleStep = Math.max(1, Math.floor((width * height) / 4000));
  const samples: number[] = [];
  for (let i = 0; i < mag.length; i += sampleStep) {
    samples.push(mag[i]!);
  }
  samples.sort((a, b) => a - b);
  const thresh = Math.max(55, samples[Math.floor(samples.length * 0.85)] ?? 80);

  // Find connected bright/contrasting foreground or strong edge bounding hull inside inner 92% frame
  const marginX = Math.floor(width * 0.04);
  const marginY = Math.floor(height * 0.04);

  // Use extreme diagonal projections (x+y min/max, x-y min/max) on strong edge points in central region
  let minSum = Infinity;
  let maxSum = -Infinity;
  let minDiff = Infinity;
  let maxDiff = -Infinity;
  let tl: Point2D | null = null;
  let br: Point2D | null = null;
  let tr: Point2D | null = null;
  let bl: Point2D | null = null;
  let edgeCount = 0;

  for (let y = marginY; y < height - marginY; y++) {
    for (let x = marginX; x < width - marginX; x++) {
      const m = mag[y * width + x]!;
      if (m < thresh) continue;
      edgeCount++;
      const sum = x + y;
      const diff = x - y;
      if (sum < minSum) {
        minSum = sum;
        tl = { x, y };
      }
      if (sum > maxSum) {
        maxSum = sum;
        br = { x, y };
      }
      if (diff > maxDiff) {
        maxDiff = diff;
        tr = { x, y };
      }
      if (diff < minDiff) {
        minDiff = diff;
        bl = { x, y };
      }
    }
  }

  if (!tl || !tr || !br || !bl || edgeCount < 60) {
    return null;
  }

  const ordered = orderQuadCorners([tl, tr, br, bl]);
  const topW = Math.hypot(ordered[1].x - ordered[0].x, ordered[1].y - ordered[0].y);
  const leftH = Math.hypot(ordered[3].x - ordered[0].x, ordered[3].y - ordered[0].y);
  const widthRatio = topW / width;
  const heightRatio = leftH / height;

  // Reject degenerate/tiny or frame-spanning false detections
  if (widthRatio < 0.08 || heightRatio < 0.08 || (widthRatio > 0.9 && heightRatio > 0.9)) {
    return null;
  }

  const area = Math.abs(
    (ordered[0].x * ordered[1].y - ordered[1].x * ordered[0].y +
      ordered[1].x * ordered[2].y - ordered[2].x * ordered[1].y +
      ordered[2].x * ordered[3].y - ordered[3].x * ordered[2].y +
      ordered[3].x * ordered[0].y - ordered[0].x * ordered[3].y) /
      2,
  );
  if (area < width * height * 0.015) {
    return null;
  }

  return {
    corners: ordered,
    edgeScore: Math.min(1, edgeCount / (2 * (topW + leftH))),
    widthRatio,
    heightRatio,
  };
}

/**
 * Estimates image sharpness via Laplacian variance (lower = blurry / motion-blurred).
 */
export function estimateSharpnessScore(imageData: ImageData): number {
  const { width, height } = imageData;
  if (width < 10 || height < 10) return 0;
  const gray = toGrayscale(imageData);
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  const step = Math.max(1, Math.floor(Math.min(width, height) / 120));

  for (let y = 1; y < height - 1; y += step) {
    for (let x = 1; x < width - 1; x += step) {
      const idx = y * width + x;
      const lap =
        gray[idx - width]! +
        gray[idx + width]! +
        gray[idx - 1]! +
        gray[idx + 1]! -
        4 * gray[idx]!;
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  return Math.max(0, sumSq / count - mean * mean);
}
