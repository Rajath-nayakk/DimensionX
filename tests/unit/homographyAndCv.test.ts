import { describe, expect, it } from 'vitest';
import {
  applyHomography,
  computeHomography,
  estimatePerspectiveSkew,
  measureMetricDistanceWithHomography,
  orderQuadCorners,
} from '../../src/engines/computer-vision/homography';
import {
  detectReferenceRectangle,
  estimateSharpnessScore,
} from '../../src/engines/computer-vision/edgeDetection';
import {
  EndpointSampleBuffer,
  PoseStabilityTracker,
  evaluateTrackingQuality,
} from '../../src/engines/tracking/stabilizer';

describe('homography, edge detection, and tracking stabilization', () => {
  it('recovers exact metric distances under projective homography', () => {
    // True plane: A4 paper 0.210 x 0.297 m mapped through a perspective camera projection
    const worldCorners = [
      { x: 0, y: 0 },
      { x: 0.21, y: 0 },
      { x: 0.21, y: 0.297 },
      { x: 0, y: 0.297 },
    ];
    // Synthetic projective camera matrix
    const P = [
      900, 40, 220,
      -20, 880, 140,
      0.15, 0.25, 1,
    ];
    const imageCorners = worldCorners.map((pt) => applyHomography(P, pt));
    const H = computeHomography(imageCorners, worldCorners);

    // Measure a 15 cm line segment in the same physical plane
    const targetStartImg = applyHomography(P, { x: 0.30, y: 0.10 });
    const targetEndImg = applyHomography(P, { x: 0.45, y: 0.10 });
    const measured = measureMetricDistanceWithHomography(H, targetStartImg, targetEndImg);
    expect(measured).toBeCloseTo(0.15, 5);
  });

  it('orders quad corners clockwise and computes perspective skew', () => {
    const unordered = [
      { x: 300, y: 400 },
      { x: 100, y: 100 },
      { x: 100, y: 400 },
      { x: 300, y: 100 },
    ];
    const ordered = orderQuadCorners(unordered);
    expect(ordered[0]).toEqual({ x: 100, y: 100 });
    expect(ordered[1]).toEqual({ x: 300, y: 100 });
    expect(ordered[2]).toEqual({ x: 300, y: 400 });
    expect(ordered[3]).toEqual({ x: 100, y: 400 });
    expect(estimatePerspectiveSkew(ordered)).toBeCloseTo(0, 6);
  });

  it('detects a high-contrast reference rectangle via Sobel edges', () => {
    const w = 160;
    const h = 120;
    const img = new ImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const inside = x >= 40 && x <= 115 && y >= 25 && y <= 95;
        const v = inside ? 245 : 25;
        img.data[idx] = v;
        img.data[idx + 1] = v;
        img.data[idx + 2] = v;
        img.data[idx + 3] = 255;
      }
    }
    const quad = detectReferenceRectangle(img);
    expect(quad).not.toBeNull();
    expect(quad!.corners[0].x).toBeGreaterThanOrEqual(38);
    expect(quad!.corners[0].x).toBeLessThanOrEqual(42);
    expect(estimateSharpnessScore(img)).toBeGreaterThan(100);
  });

  it('stabilizes noisy endpoint samples, rejects outliers, and resets on reticle jump', () => {
    const buf = new EndpointSampleBuffer({ jumpResetMeters: 0.05 });
    for (let i = 0; i < 6; i++) {
      buf.push({
        point: { x: 1.0 + (i % 2) * 0.002, y: 0, z: -1.5 },
        normal: { x: 0, y: 1, z: 0 },
        timestampMs: i * 16,
      });
    }
    // Inject a wild spike outlier (still within jumpReset? No, 0.03m spike)
    buf.push({
      point: { x: 1.03, y: 0, z: -1.5 },
      normal: { x: 0, y: 1, z: 0 },
      timestampMs: 120,
    });

    const stab = buf.getStabilized();
    expect(stab).not.toBeNull();
    expect(stab!.point.x).toBeCloseTo(1.001, 2);
    expect(stab!.isStable).toBe(true);

    // Jump 20 cm to a new surface -> buffer must reset
    const wasReset = buf.push({
      point: { x: 1.25, y: 0, z: -1.5 },
      normal: { x: 0, y: 1, z: 0 },
      timestampMs: 150,
    });
    expect(wasReset).toBe(true);
    expect(buf.count).toBe(1);
  });

  it('evaluates honest tracking states from pose stability and sample spread', () => {
    const tracker = new PoseStabilityTracker();
    tracker.recordPose({ x: 0, y: 1.4, z: 0 }, 0);
    const steady = tracker.recordPose({ x: 0.005, y: 1.4, z: 0 }, 100);
    expect(steady.stabilityScore).toBeGreaterThan(0.9);

    expect(
      evaluateTrackingQuality({
        sessionActive: true,
        hasViewerPose: true,
        hasHitTestResult: true,
        stabilityScore: steady.stabilityScore,
        bufferSampleCount: 6,
        bufferSpreadMeters: 0.004,
      }),
    ).toBe('stable-tracking');

    expect(
      evaluateTrackingQuality({
        sessionActive: true,
        hasViewerPose: true,
        hasHitTestResult: true,
        stabilityScore: 0.2,
        bufferSampleCount: 6,
        bufferSpreadMeters: 0.004,
      }),
    ).toBe('move-device-slowly');
  });
});
