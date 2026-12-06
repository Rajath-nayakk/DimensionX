import type { Point3D, TrackingQualityState } from '../../types/measurement';
import { euclideanDistance3D } from '../geometry/spatialMath';

export interface EndpointSample {
  point: Point3D;
  normal?: Point3D;
  timestampMs: number;
}

export interface StabilizedEndpointResult {
  point: Point3D;
  sampleCount: number;
  acceptedCount: number;
  spreadMeters: number;
  isStable: boolean;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * Multi-frame endpoint sample buffer with reticle-jump reset, surface normal consistency check,
 * and MAD (Median Absolute Deviation) outlier rejection.
 */
export class EndpointSampleBuffer {
  private samples: EndpointSample[] = [];
  private readonly maxSamples: number;
  private readonly jumpResetMeters: number;
  private readonly minNormalCosine: number;

  constructor(options?: {
    maxSamples?: number;
    jumpResetMeters?: number;
    minNormalCosine?: number;
  }) {
    this.maxSamples = options?.maxSamples ?? 15;
    this.jumpResetMeters = options?.jumpResetMeters ?? 0.045; // 4.5 cm reticle jump resets buffer
    this.minNormalCosine = options?.minNormalCosine ?? 0.88; // ~28 deg surface plane shift
  }

  clear(): void {
    this.samples = [];
  }

  get count(): number {
    return this.samples.length;
  }

  /**
   * Push a new hit-test sample. Automatically resets the buffer if the reticle jumped
   * to a different distance or unrelated physical surface normal.
   */
  push(sample: EndpointSample): boolean {
    let wasReset = false;
    if (this.samples.length > 0) {
      const prev = this.samples[this.samples.length - 1]!;
      const dist = euclideanDistance3D(prev.point, sample.point);
      if (dist > this.jumpResetMeters) {
        this.samples = [];
        wasReset = true;
      } else if (prev.normal && sample.normal) {
        const dot =
          prev.normal.x * sample.normal.x +
          prev.normal.y * sample.normal.y +
          prev.normal.z * sample.normal.z;
        if (dot < this.minNormalCosine) {
          this.samples = [];
          wasReset = true;
        }
      }
    }

    this.samples.push(sample);
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
    return wasReset;
  }

  /**
   * Computes median-filtered, outlier-rejected 3D endpoint coordinates and observed spread.
   */
  getStabilized(): StabilizedEndpointResult | null {
    if (this.samples.length === 0) return null;

    if (this.samples.length < 3) {
      const latest = this.samples[this.samples.length - 1]!;
      return {
        point: { ...latest.point },
        sampleCount: this.samples.length,
        acceptedCount: this.samples.length,
        spreadMeters: 0,
        isStable: false,
      };
    }

    const xs = this.samples.map((s) => s.point.x);
    const ys = this.samples.map((s) => s.point.y);
    const zs = this.samples.map((s) => s.point.z);
    const medPoint: Point3D = {
      x: median(xs),
      y: median(ys),
      z: median(zs),
    };

    const dists = this.samples.map((s) => euclideanDistance3D(s.point, medPoint));
    const medDist = median(dists);
    const mad = median(dists.map((d) => Math.abs(d - medDist)));
    const outlierCutoff = Math.max(0.008, medDist + 2.5 * 1.4826 * mad);

    const inliers = this.samples.filter((_, idx) => dists[idx]! <= outlierCutoff);
    const active = inliers.length >= 2 ? inliers : this.samples;

    const refinedPoint: Point3D = {
      x: median(active.map((s) => s.point.x)),
      y: median(active.map((s) => s.point.y)),
      z: median(active.map((s) => s.point.z)),
    };

    const maxSpread = active.reduce(
      (maxD, s) => Math.max(maxD, euclideanDistance3D(s.point, refinedPoint)),
      0,
    );

    return {
      point: refinedPoint,
      sampleCount: this.samples.length,
      acceptedCount: active.length,
      spreadMeters: maxSpread,
      isStable: active.length >= 4 && maxSpread <= 0.015,
    };
  }
}

/**
 * Tracks real WebXR viewer pose deltas between frames to detect rapid motion or tracking jitter.
 * Uses only real pose observations; never fabricates external sensor confidence.
 */
export class PoseStabilityTracker {
  private lastPos: Point3D | null = null;
  private lastTimeMs: number | null = null;
  private velocityHistory: number[] = [];

  reset(): void {
    this.lastPos = null;
    this.lastTimeMs = null;
    this.velocityHistory = [];
  }

  recordPose(pos: Point3D, timestampMs: number): { speedMps: number; stabilityScore: number } {
    if (
      !Number.isFinite(timestampMs) ||
      !Number.isFinite(pos.x) ||
      !Number.isFinite(pos.y) ||
      !Number.isFinite(pos.z)
    ) {
      const avgSpeed =
        this.velocityHistory.length > 0
          ? this.velocityHistory.reduce((s, v) => s + v, 0) / this.velocityHistory.length
          : 0;
      const stabilityScore = Math.max(0, Math.min(1, 1 - Math.max(0, avgSpeed - 0.12) / 0.75));
      return { speedMps: avgSpeed, stabilityScore };
    }
    if (this.lastPos && this.lastTimeMs !== null) {
      const dt = Math.max(0.001, (timestampMs - this.lastTimeMs) / 1000);
      const speed = euclideanDistance3D(this.lastPos, pos) / dt;
      if (Number.isFinite(speed)) {
        this.velocityHistory.push(speed);
        if (this.velocityHistory.length > 10) this.velocityHistory.shift();
      }
    }
    this.lastPos = { ...pos };
    this.lastTimeMs = timestampMs;

    const avgSpeed =
      this.velocityHistory.length > 0
        ? this.velocityHistory.reduce((s, v) => s + v, 0) / this.velocityHistory.length
        : 0;

    // Steady hand speed (< 0.15 m/s) -> high stability; fast panning (> 0.8 m/s) -> low stability
    const stabilityScore = Math.max(0, Math.min(1, 1 - Math.max(0, avgSpeed - 0.12) / 0.75));
    return { speedMps: avgSpeed, stabilityScore };
  }
}

export interface TrackingStatusInput {
  sessionActive: boolean;
  hasViewerPose: boolean;
  hasHitTestResult: boolean;
  stabilityScore: number;
  bufferSampleCount: number;
  bufferSpreadMeters: number;
  calibrationRecommended?: boolean;
}

/**
 * Evaluates honest, observable WebXR tracking quality state from actual session signals.
 */
export function evaluateTrackingQuality(input: TrackingStatusInput): TrackingQualityState {
  if (!input.sessionActive) return 'unavailable';
  if (!input.hasViewerPose) return 'initializing';
  if (input.stabilityScore < 0.35) return 'move-device-slowly';
  if (!input.hasHitTestResult) return 'scanning-surface';
  if (input.bufferSpreadMeters > 0.025) return 'unstable-tracking';
  if (input.bufferSampleCount < 3) return 'insufficient-surface';
  if (input.calibrationRecommended) return 'calibration-recommended';
  if (input.bufferSampleCount >= 5 && input.bufferSpreadMeters <= 0.012) {
    return 'stable-tracking';
  }
  return 'ready-to-measure';
}
