import { describe, expect, it } from 'vitest';
import {
  analyzePolygon2D,
  analyzePolygon3D,
  angleThreePoints2D,
  angleThreePoints3D,
  circleArea,
  circleCircumference,
  coneVolume,
  cuboidVolume,
  cylinderVolume,
  distance2D,
  euclideanDistance3D,
  fitCircleKasa2D,
  horizontalDistance3D,
  isSimplePolygon2D,
  rectangleArea,
  sphereVolume,
  triangleAreaFromPoints2D,
  triangleAreaFromSides,
  verticalHeight3D,
} from '../../src/engines/geometry/spatialMath';
import { formatArea, formatLength, formatVolume, metersToUnit, unitToMeters } from '../../src/engines/geometry/units';

describe('spatialMath geometry engine', () => {
  it('computes 3D Euclidean, vertical, and horizontal distances accurately', () => {
    const p1 = { x: 1, y: 0.5, z: -2 };
    const p2 = { x: 4, y: 4.5, z: -2 };
    expect(euclideanDistance3D(p1, p2)).toBeCloseTo(5, 8);
    expect(verticalHeight3D(p1, p2)).toBeCloseTo(4, 8);
    expect(horizontalDistance3D(p1, p2)).toBeCloseTo(3, 8);
    expect(distance2D({ x: 0, y: 0 }, { x: 3, y: 4 })).toBeCloseTo(5, 8);
  });

  it('rejects non-finite coordinates', () => {
    expect(() => euclideanDistance3D({ x: NaN, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toThrow();
    expect(() => distance2D({ x: Infinity, y: 0 }, { x: 0, y: 0 })).toThrow();
  });

  it('computes interior and exterior angles accurately', () => {
    const rightAngle = angleThreePoints3D(
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
    );
    expect(rightAngle.interiorDegrees).toBeCloseTo(90, 6);
    expect(rightAngle.exteriorDegrees).toBeCloseTo(270, 6);

    const straight = angleThreePoints2D({ x: -2, y: 0 }, { x: 0, y: 0 }, { x: 3, y: 0 });
    expect(straight.interiorDegrees).toBeCloseTo(180, 6);

    expect(() =>
      angleThreePoints2D({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }),
    ).toThrow();
  });

  it('computes areas for rectangles, triangles, circles, and irregular polygons', () => {
    expect(rectangleArea(3.5, 2)).toBeCloseTo(7, 8);
    expect(triangleAreaFromSides(3, 4, 5)).toBeCloseTo(6, 8);
    expect(triangleAreaFromPoints2D({ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 })).toBeCloseTo(6, 8);
    expect(() => triangleAreaFromSides(1, 2, 10)).toThrow();

    expect(circleArea(2)).toBeCloseTo(4 * Math.PI, 8);
    expect(circleCircumference(2)).toBeCloseTo(4 * Math.PI, 8);
  });

  it('detects self-intersecting polygons and computes planar 3D polygon area', () => {
    const lShape = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 4 },
      { x: 0, y: 4 },
    ];
    expect(isSimplePolygon2D(lShape)).toBe(true);
    const poly = analyzePolygon2D(lShape, true);
    expect(poly.area).toBeCloseTo(12, 8);
    expect(poly.perimeter).toBeCloseTo(16, 8);

    const bowtie = [
      { x: 0, y: 0 },
      { x: 4, y: 4 },
      { x: 4, y: 0 },
      { x: 0, y: 4 },
    ];
    expect(isSimplePolygon2D(bowtie)).toBe(false);
    expect(() => analyzePolygon2D(bowtie, true)).toThrow();

    // Tilted planar 3D square (side 2m in tilted plane)
    const tilted = analyzePolygon3D([
      { x: 0, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
      { x: 2, y: 2, z: 0 },
      { x: 0, y: 2, z: 0 },
    ]);
    expect(tilted.isPlanar).toBe(true);
    expect(tilted.areaSqMeters).toBeCloseTo(4, 6);

    const nonPlanar = analyzePolygon3D([
      { x: 0, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
      { x: 2, y: 0, z: 2 },
      { x: 0, y: 0.5, z: 2 },
    ]);
    expect(nonPlanar.isPlanar).toBe(false);
  });

  it('computes volumes and rejects negative inputs', () => {
    expect(cuboidVolume(2, 3, 4)).toBeCloseTo(24, 8);
    expect(cylinderVolume(1, 5)).toBeCloseTo(5 * Math.PI, 8);
    expect(sphereVolume(3)).toBeCloseTo(36 * Math.PI, 8);
    expect(coneVolume(3, 4)).toBeCloseTo(12 * Math.PI, 8);
    expect(() => cuboidVolume(-1, 2, 3)).toThrow();
  });

  it('fits circles via Kasa least squares and rejects collinear points', () => {
    const r = 0.25;
    const cx = 1.5;
    const cy = -0.5;
    const pts = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a) => ({
      x: cx + r * Math.cos(a),
      y: cy + r * Math.sin(a),
    }));
    const fit = fitCircleKasa2D(pts);
    expect(fit.radius).toBeCloseTo(r, 6);
    expect(fit.diameter).toBeCloseTo(0.5, 6);
    expect(fit.center.x).toBeCloseTo(cx, 6);
    expect(fit.center.y).toBeCloseTo(cy, 6);

    expect(() =>
      fitCircleKasa2D([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ]),
    ).toThrow();
  });

  it('converts and formats units accurately', () => {
    expect(metersToUnit(1, 'cm')).toBeCloseTo(100, 6);
    expect(metersToUnit(1, 'mm')).toBeCloseTo(1000, 6);
    expect(metersToUnit(0.3048, 'ft')).toBeCloseTo(1, 6);
    expect(unitToMeters(10, 'in')).toBeCloseTo(0.254, 6);
    expect(formatLength(1.8288, 'ft-in', 0)).toBe(`6' 0"`);
    expect(formatArea(2, 'cm')).toContain('20000.0 cm²');
    expect(formatVolume(0.005, 'm')).toContain('5.0 L');
  });
});
