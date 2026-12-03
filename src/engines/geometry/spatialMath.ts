import type { Point2D, Point3D } from '../../types/measurement';

function assertFinitePoint3D(p: Point3D, label: string): void {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
    throw new RangeError(`${label} coordinates must be finite numbers`);
  }
}

function assertFinitePoint2D(p: Point2D, label: string): void {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
    throw new RangeError(`${label} coordinates must be finite numbers`);
  }
}

function assertPositiveFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive finite number`);
  }
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative finite number`);
  }
}

/**
 * 3D Euclidean distance in metres between two world-space points.
 */
export function euclideanDistance3D(p1: Point3D, p2: Point3D): number {
  assertFinitePoint3D(p1, 'p1');
  assertFinitePoint3D(p2, 'p2');
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dz = p2.z - p1.z;
  return Math.hypot(dx, dy, dz);
}

/**
 * Vertical displacement (|y2 - y1|) in a gravity-aligned Y-up coordinate system.
 */
export function verticalHeight3D(p1: Point3D, p2: Point3D): number {
  assertFinitePoint3D(p1, 'p1');
  assertFinitePoint3D(p2, 'p2');
  return Math.abs(p2.y - p1.y);
}

/**
 * Horizontal ground-plane distance (XZ plane) in a gravity-aligned Y-up coordinate system.
 */
export function horizontalDistance3D(p1: Point3D, p2: Point3D): number {
  assertFinitePoint3D(p1, 'p1');
  assertFinitePoint3D(p2, 'p2');
  return Math.hypot(p2.x - p1.x, p2.z - p1.z);
}

/**
 * 2D Euclidean distance between two points.
 */
export function distance2D(p1: Point2D, p2: Point2D): number {
  assertFinitePoint2D(p1, 'p1');
  assertFinitePoint2D(p2, 'p2');
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

export interface AngleResult {
  interiorDegrees: number;
  exteriorDegrees: number;
  radians: number;
}

/**
 * Compute interior & exterior angle at vertex B formed by segments BA and BC in 3D.
 */
export function angleThreePoints3D(a: Point3D, vertex: Point3D, c: Point3D): AngleResult {
  assertFinitePoint3D(a, 'a');
  assertFinitePoint3D(vertex, 'vertex');
  assertFinitePoint3D(c, 'c');

  const ba = { x: a.x - vertex.x, y: a.y - vertex.y, z: a.z - vertex.z };
  const bc = { x: c.x - vertex.x, y: c.y - vertex.y, z: c.z - vertex.z };
  const magBA = Math.hypot(ba.x, ba.y, ba.z);
  const magBC = Math.hypot(bc.x, bc.y, bc.z);

  if (magBA < 1e-9 || magBC < 1e-9) {
    throw new RangeError('Points must not coincide with the angle vertex');
  }

  const dot = ba.x * bc.x + ba.y * bc.y + ba.z * bc.z;
  const cosTheta = Math.max(-1, Math.min(1, dot / (magBA * magBC)));
  const radians = Math.acos(cosTheta);
  const interiorDegrees = (radians * 180) / Math.PI;
  return {
    interiorDegrees,
    exteriorDegrees: 360 - interiorDegrees,
    radians,
  };
}

/**
 * Compute interior & exterior angle at vertex B formed by segments BA and BC in 2D.
 */
export function angleThreePoints2D(a: Point2D, vertex: Point2D, c: Point2D): AngleResult {
  return angleThreePoints3D(
    { x: a.x, y: a.y, z: 0 },
    { x: vertex.x, y: vertex.y, z: 0 },
    { x: c.x, y: c.y, z: 0 },
  );
}

export function rectangleArea(width: number, height: number): number {
  assertNonNegativeFinite(width, 'width');
  assertNonNegativeFinite(height, 'height');
  return width * height;
}

export function triangleAreaFromSides(a: number, b: number, c: number): number {
  assertPositiveFinite(a, 'side a');
  assertPositiveFinite(b, 'side b');
  assertPositiveFinite(c, 'side c');
  if (a + b <= c || a + c <= b || b + c <= a) {
    throw new RangeError('Sides do not satisfy the triangle inequality');
  }
  const s = (a + b + c) / 2;
  return Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
}

export function triangleAreaFromPoints2D(p1: Point2D, p2: Point2D, p3: Point2D): number {
  assertFinitePoint2D(p1, 'p1');
  assertFinitePoint2D(p2, 'p2');
  assertFinitePoint2D(p3, 'p3');
  return Math.abs((p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y)) / 2);
}

export function circleArea(radius: number): number {
  assertNonNegativeFinite(radius, 'radius');
  return Math.PI * radius * radius;
}

export function circleCircumference(radius: number): number {
  assertNonNegativeFinite(radius, 'radius');
  return 2 * Math.PI * radius;
}

function orientation(p: Point2D, q: Point2D, r: Point2D): number {
  const val = (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
  if (Math.abs(val) < 1e-10) return 0;
  return val > 0 ? 1 : 2;
}

function onSegment(p: Point2D, q: Point2D, r: Point2D): boolean {
  return (
    q.x <= Math.max(p.x, r.x) + 1e-10 &&
    q.x >= Math.min(p.x, r.x) - 1e-10 &&
    q.y <= Math.max(p.y, r.y) + 1e-10 &&
    q.y >= Math.min(p.y, r.y) - 1e-10
  );
}

export function segmentsIntersect2D(p1: Point2D, q1: Point2D, p2: Point2D, q2: Point2D): boolean {
  const o1 = orientation(p1, q1, p2);
  const o2 = orientation(p1, q1, q2);
  const o3 = orientation(p2, q2, p1);
  const o4 = orientation(p2, q2, q1);

  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, q2, q1)) return true;
  if (o3 === 0 && onSegment(p2, p1, q2)) return true;
  if (o4 === 0 && onSegment(p2, q1, q2)) return true;
  return false;
}

/**
 * Checks whether a 2D polygon has no self-intersecting non-adjacent edges.
 */
export function isSimplePolygon2D(points: Point2D[]): boolean {
  if (points.length < 3) return false;
  for (let i = 0; i < points.length; i++) {
    assertFinitePoint2D(points[i]!, `point[${i}]`);
  }
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a1 = points[i]!;
    const a2 = points[(i + 1) % n]!;
    for (let j = i + 2; j < n; j++) {
      // Skip adjacent closing edge
      if (i === 0 && j === n - 1) continue;
      const b1 = points[j]!;
      const b2 = points[(j + 1) % n]!;
      if (segmentsIntersect2D(a1, a2, b1, b2)) {
        return false;
      }
    }
  }
  return true;
}

export interface PolygonAnalysis {
  area: number;
  perimeter: number;
  isSimple: boolean;
  centroid: Point2D;
}

/**
 * Shoelace polygon area & perimeter in 2D. Rejects self-intersecting polygons if `requireSimple` is true.
 */
export function analyzePolygon2D(points: Point2D[], requireSimple = false): PolygonAnalysis {
  if (points.length < 3) {
    throw new RangeError('A polygon requires at least 3 vertices');
  }
  const simple = isSimplePolygon2D(points);
  if (requireSimple && !simple) {
    throw new RangeError('Polygon edges self-intersect; reorder points to form a non-crossing loop');
  }

  let twiceArea = 0;
  let perimeter = 0;
  let cx = 0;
  let cy = 0;
  const n = points.length;

  for (let i = 0; i < n; i++) {
    const p1 = points[i]!;
    const p2 = points[(i + 1) % n]!;
    const cross = p1.x * p2.y - p2.x * p1.y;
    twiceArea += cross;
    cx += (p1.x + p2.x) * cross;
    cy += (p1.y + p2.y) * cross;
    perimeter += distance2D(p1, p2);
  }

  const signedArea = twiceArea / 2;
  const area = Math.abs(signedArea);
  const centroid =
    Math.abs(twiceArea) > 1e-9
      ? { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea) }
      : {
          x: points.reduce((s, p) => s + p.x, 0) / n,
          y: points.reduce((s, p) => s + p.y, 0) / n,
        };

  return { area, perimeter, isSimple: simple, centroid };
}

export interface PlanarPolygon3DResult {
  areaSqMeters: number;
  perimeterMeters: number;
  maxPlaneDeviationMeters: number;
  isPlanar: boolean;
  isSimple: boolean;
  projected2D: Point2D[];
}

/**
 * Projects 3D polygon points onto their best-fit Newell plane, checks planarity & self-intersection,
 * and computes exact planar area and perimeter.
 */
export function analyzePolygon3D(
  points: Point3D[],
  planarityToleranceMeters = 0.03,
): PlanarPolygon3DResult {
  if (points.length < 3) {
    throw new RangeError('A polygon requires at least 3 points');
  }
  points.forEach((p, idx) => assertFinitePoint3D(p, `point[${idx}]`));

  // Centroid
  const centroid: Point3D = {
    x: points.reduce((s, p) => s + p.x, 0) / points.length,
    y: points.reduce((s, p) => s + p.y, 0) / points.length,
    z: points.reduce((s, p) => s + p.z, 0) / points.length,
  };

  // Newell normal
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < points.length; i++) {
    const curr = points[i]!;
    const next = points[(i + 1) % points.length]!;
    nx += (curr.y - next.y) * (curr.z + next.z);
    ny += (curr.z - next.z) * (curr.x + next.x);
    nz += (curr.x - next.x) * (curr.y + next.y);
  }
  const nLen = Math.hypot(nx, ny, nz);
  if (nLen < 1e-9) {
    return {
      areaSqMeters: 0,
      perimeterMeters: points.reduce(
        (s, p, i) => s + euclideanDistance3D(p, points[(i + 1) % points.length]!),
        0,
      ),
      maxPlaneDeviationMeters: 0,
      isPlanar: true,
      isSimple: false,
      projected2D: points.map((p) => ({ x: p.x, y: p.z })),
    };
  }
  const normal = { x: nx / nLen, y: ny / nLen, z: nz / nLen };

  // Orthonormal basis (u, v) on the plane
  const refAxis = Math.abs(normal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const ux = normal.y * refAxis.z - normal.z * refAxis.y;
  const uy = normal.z * refAxis.x - normal.x * refAxis.z;
  const uz = normal.x * refAxis.y - normal.y * refAxis.x;
  const uLen = Math.hypot(ux, uy, uz);
  const u = { x: ux / uLen, y: uy / uLen, z: uz / uLen };
  const v = {
    x: normal.y * u.z - normal.z * u.y,
    y: normal.z * u.x - normal.x * u.z,
    z: normal.x * u.y - normal.y * u.x,
  };

  let maxDev = 0;
  const projected2D: Point2D[] = points.map((p) => {
    const rel = { x: p.x - centroid.x, y: p.y - centroid.y, z: p.z - centroid.z };
    const dev = Math.abs(rel.x * normal.x + rel.y * normal.y + rel.z * normal.z);
    if (dev > maxDev) maxDev = dev;
    return {
      x: rel.x * u.x + rel.y * u.y + rel.z * u.z,
      y: rel.x * v.x + rel.y * v.y + rel.z * v.z,
    };
  });

  const analysis = analyzePolygon2D(projected2D, false);
  const perimeter3D = points.reduce(
    (s, p, i) => s + euclideanDistance3D(p, points[(i + 1) % points.length]!),
    0,
  );

  return {
    areaSqMeters: analysis.area,
    perimeterMeters: perimeter3D,
    maxPlaneDeviationMeters: maxDev,
    isPlanar: maxDev <= planarityToleranceMeters,
    isSimple: analysis.isSimple,
    projected2D,
  };
}

export function cuboidVolume(length: number, width: number, height: number): number {
  assertNonNegativeFinite(length, 'length');
  assertNonNegativeFinite(width, 'width');
  assertNonNegativeFinite(height, 'height');
  return length * width * height;
}

export function cylinderVolume(radius: number, height: number): number {
  assertNonNegativeFinite(radius, 'radius');
  assertNonNegativeFinite(height, 'height');
  return Math.PI * radius * radius * height;
}

export function sphereVolume(radius: number): number {
  assertNonNegativeFinite(radius, 'radius');
  return (4 / 3) * Math.PI * radius * radius * radius;
}

export function coneVolume(radius: number, height: number): number {
  assertNonNegativeFinite(radius, 'radius');
  assertNonNegativeFinite(height, 'height');
  return (1 / 3) * Math.PI * radius * radius * height;
}

export interface CircleFitResult {
  center: Point2D;
  radius: number;
  diameter: number;
  rmsResidual: number;
}

/**
 * Algebraic circle fit (Kasa least-squares method) for >= 3 non-collinear 2D points.
 */
export function fitCircleKasa2D(points: Point2D[]): CircleFitResult {
  if (points.length < 3) {
    throw new RangeError('Circle fitting requires at least 3 points');
  }
  points.forEach((p, idx) => assertFinitePoint2D(p, `point[${idx}]`));

  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumYY = 0;
  let sumXY = 0;
  let sumXZ = 0;
  let sumYZ = 0;
  let sumZ = 0;

  // Center coordinates for numerical stability
  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;

  for (const p of points) {
    const x = p.x - meanX;
    const y = p.y - meanY;
    const z = x * x + y * y;
    sumX += x;
    sumY += y;
    sumXX += x * x;
    sumYY += y * y;
    sumXY += x * y;
    sumXZ += x * z;
    sumYZ += y * z;
    sumZ += z;
  }

  // Solve 3x3 linear system [sumXX, sumXY, sumX; sumXY, sumYY, sumY; sumX, sumY, n] * [A, B, C]^T = [-sumXZ, -sumYZ, -sumZ]^T
  // Note sumX == 0 and sumY == 0 due to centering, simplifying to 2x2!
  const det = sumXX * sumYY - sumXY * sumXY;
  if (Math.abs(det) < 1e-12) {
    throw new RangeError('Points are collinear and cannot define a circle');
  }

  const a = (-sumXZ * sumYY + sumYZ * sumXY) / det;
  const b = (-sumXX * sumYZ + sumXY * sumXZ) / det;
  const c = -(sumZ + a * sumX + b * sumY) / n;

  const cx = -a / 2;
  const cy = -b / 2;
  const rSq = cx * cx + cy * cy - c;
  if (rSq <= 0) {
    throw new RangeError('Degenerate point configuration produced invalid radius');
  }
  const radius = Math.sqrt(rSq);
  const center = { x: cx + meanX, y: cy + meanY };

  const sqErr = points.reduce((sum, p) => {
    const d = Math.hypot(p.x - center.x, p.y - center.y) - radius;
    return sum + d * d;
  }, 0);

  return {
    center,
    radius,
    diameter: radius * 2,
    rmsResidual: Math.sqrt(sqErr / n),
  };
}
