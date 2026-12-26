/**
 * Pure 3D Linear Algebra & Computational Geometry utilities for VECTOR LAB.
 * Strictly decoupled from Three.js, React, and DOM rendering.
 *
 * Coordinate System (Right-handed 3D Cartesian):
 *   +X: Right
 *   +Y: Up (elevation)
 *   +Z: Forward (toward viewer)
 */

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * 2x2 Matrix acting on the horizontal (X, Z) plane:
 *   | x' |   | a  b | | x |
 *   | z' | = | c  d | | z |
 * Linear transformations always act around the origin (0, 0, 0).
 */
export interface Mat2XZ {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
}

export interface Box3D {
  readonly minX: number;
  readonly minY: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly maxZ: number;
}

export const ZERO3: Vec3 = { x: 0, y: 0, z: 0 };
export const UNIT_X: Vec3 = { x: 1, y: 0, z: 0 };
export const UNIT_Y: Vec3 = { x: 0, y: 1, z: 0 };
export const UNIT_Z: Vec3 = { x: 0, y: 0, z: 1 };

export const MAT2_IDENTITY: Mat2XZ = { a: 1, b: 0, c: 0, d: 1 };

export function cleanZero(n: number): number {
  return Math.abs(n) < 1e-9 ? 0 : n;
}

export function roundNum(n: number, digits = 2): number {
  const f = 10 ** digits;
  return cleanZero(Math.round(n * f) / f);
}

export function vec3(x: number, y: number, z: number): Vec3 {
  return { x: cleanZero(x), y: cleanZero(y), z: cleanZero(z) };
}

export function add3(u: Vec3, v: Vec3): Vec3 {
  return vec3(u.x + v.x, u.y + v.y, u.z + v.z);
}

export function sub3(u: Vec3, v: Vec3): Vec3 {
  return vec3(u.x - v.x, u.y - v.y, u.z - v.z);
}

export function scale3(v: Vec3, k: number): Vec3 {
  return vec3(v.x * k, v.y * k, v.z * k);
}

export function neg3(v: Vec3): Vec3 {
  return vec3(-v.x, -v.y, -v.z);
}

export function linearCombination3(k1: number, v1: Vec3, k2: number, v2: Vec3): Vec3 {
  return add3(scale3(v1, k1), scale3(v2, k2));
}

export function dot3(u: Vec3, v: Vec3): number {
  return cleanZero(u.x * v.x + u.y * v.y + u.z * v.z);
}

export function cross3(u: Vec3, v: Vec3): Vec3 {
  return vec3(
    u.y * v.z - u.z * v.y,
    u.z * v.x - u.x * v.z,
    u.x * v.y - u.y * v.x
  );
}

export function normSq3(v: Vec3): number {
  return v.x * v.x + v.y * v.y + v.z * v.z;
}

export function norm3(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function distance3(u: Vec3, v: Vec3): number {
  return Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z);
}

export function normalize3(v: Vec3): Vec3 {
  const len = norm3(v);
  if (len < 1e-9) return ZERO3;
  return scale3(v, 1 / len);
}

export function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return vec3(
    a.x + (b.x - a.x) * t,
    a.y + (b.y - a.y) * t,
    a.z + (b.z - a.z) * t
  );
}

/* ---------- 2x2 Linear Transformations on the Horizontal (X, Z) Plane ---------- */

export function mat2XZ(a: number, b: number, c: number, d: number): Mat2XZ {
  return {
    a: cleanZero(a),
    b: cleanZero(b),
    c: cleanZero(c),
    d: cleanZero(d),
  };
}

export function mat2RotationXZ(degrees: number): Mat2XZ {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return mat2XZ(cos, -sin, sin, cos);
}

export function mat2ScaleXZ(sx: number, sz: number): Mat2XZ {
  return mat2XZ(sx, 0, 0, sz);
}

export function mat2ReflectAcrossZ(): Mat2XZ {
  return mat2XZ(-1, 0, 0, 1);
}

export function mat2ReflectAcrossX(): Mat2XZ {
  return mat2XZ(1, 0, 0, -1);
}

/** Matrix composition (m2 applied after m1): (m2 * m1) * v = m2 * (m1 * v) */
export function mulMat2XZ(m2: Mat2XZ, m1: Mat2XZ): Mat2XZ {
  return mat2XZ(
    m2.a * m1.a + m2.b * m1.c,
    m2.a * m1.b + m2.b * m1.d,
    m2.c * m1.a + m2.d * m1.c,
    m2.c * m1.b + m2.d * m1.d
  );
}

export function detMat2XZ(m: Mat2XZ): number {
  return cleanZero(m.a * m.d - m.b * m.c);
}

export function invMat2XZ(m: Mat2XZ): Mat2XZ | null {
  const det = detMat2XZ(m);
  if (Math.abs(det) < 1e-6) return null;
  const invDet = 1 / det;
  return mat2XZ(m.d * invDet, -m.b * invDet, -m.c * invDet, m.a * invDet);
}

export function applyMat2ToVec3(m: Mat2XZ, v: Vec3): Vec3 {
  return vec3(m.a * v.x + m.b * v.z, v.y, m.c * v.x + m.d * v.z);
}

/**
 * Transforms an axis-aligned 3D tile box by a 2x2 linear transformation on the (X, Z) plane
 * and returns the transformed world-space bounding box + exact 4 transformed XZ corners.
 */
export function transformBoxXZ(
  box: Box3D,
  m: Mat2XZ
): {
  readonly bounds: Box3D;
  readonly cornersXZ: readonly { readonly x: number; readonly z: number }[];
} {
  const rawCorners = [
    { x: box.minX, z: box.minZ },
    { x: box.maxX, z: box.minZ },
    { x: box.maxX, z: box.maxZ },
    { x: box.minX, z: box.maxZ },
  ];

  const transformed = rawCorners.map((pt) => ({
    x: cleanZero(m.a * pt.x + m.b * pt.z),
    z: cleanZero(m.c * pt.x + m.d * pt.z),
  }));

  const xs = transformed.map((p) => p.x);
  const zs = transformed.map((p) => p.z);

  return {
    cornersXZ: transformed,
    bounds: {
      minX: Math.min(...xs),
      minY: box.minY,
      minZ: Math.min(...zs),
      maxX: Math.max(...xs),
      maxY: box.maxY,
      maxZ: Math.max(...zs),
    },
  };
}

/**
 * Point-in-convex-quad test on the XZ plane (works for rotated / sheared / reflected tiles!).
 */
export function pointInQuadXZ(
  px: number,
  pz: number,
  corners: readonly { readonly x: number; readonly z: number }[],
  margin = 0
): boolean {
  // Check signed cross products for all 4 edges (orientation-independent for reflections!)
  let hasPos = false;
  let hasNeg = false;

  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len = Math.hypot(ex, ez);
    if (len < 1e-9) return false;
    // Signed distance to edge
    const signedDist = ((px - a.x) * ez - (pz - a.z) * ex) / len;
    if (signedDist > margin) hasPos = true;
    else if (signedDist < -margin) hasNeg = true;
  }

  return !(hasPos && hasNeg);
}

/* ---------- 3D AABB & Segment Intersection ---------- */

export function boxFromCenterSize(center: Vec3, sx: number, sy: number, sz: number): Box3D {
  return {
    minX: cleanZero(center.x - sx / 2),
    minY: cleanZero(center.y - sy / 2),
    minZ: cleanZero(center.z - sz / 2),
    maxX: cleanZero(center.x + sx / 2),
    maxY: cleanZero(center.y + sy / 2),
    maxZ: cleanZero(center.z + sz / 2),
  };
}

export function pointInBox3D(p: Vec3, b: Box3D, expand = 0): boolean {
  return (
    p.x >= b.minX - expand &&
    p.x <= b.maxX + expand &&
    p.y >= b.minY - expand &&
    p.y <= b.maxY + expand &&
    p.z >= b.minZ - expand &&
    p.z <= b.maxZ + expand
  );
}

/**
 * 3D Slab line-segment vs AABB intersection test.
 * Returns earliest t in [0, 1], or null if no hit.
 */
export function segmentBox3DHitT(
  p0: Vec3,
  p1: Vec3,
  box: Box3D,
  expand = 0
): number | null {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;

  let tMin = 0;
  let tMax = 1;

  const axes: readonly [number, number, number, number][] = [
    [p0.x, dx, box.minX - expand, box.maxX + expand],
    [p0.y, dy, box.minY - expand, box.maxY + expand],
    [p0.z, dz, box.minZ - expand, box.maxZ + expand],
  ];

  for (const [origin, dir, bMin, bMax] of axes) {
    if (Math.abs(dir) < 1e-12) {
      if (origin < bMin || origin > bMax) return null;
    } else {
      let t1 = (bMin - origin) / dir;
      let t2 = (bMax - origin) / dir;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
  }

  return tMin;
}

/* ---------- Formatting ---------- */

export function formatNum(n: number, maxDecimals = 2): string {
  const clean = roundNum(n, maxDecimals);
  return Number.isInteger(clean)
    ? String(clean)
    : clean.toFixed(maxDecimals).replace(/0+$/, '').replace(/\.$/, '');
}

export function formatVec3(v: Vec3, maxDecimals = 2): string {
  return `(${formatNum(v.x, maxDecimals)}, ${formatNum(v.y, maxDecimals)}, ${formatNum(v.z, maxDecimals)})`;
}

export function formatMat2XZ(m: Mat2XZ): string {
  return `[[${formatNum(m.a, 2)}, ${formatNum(m.b, 2)}], [${formatNum(m.c, 2)}, ${formatNum(m.d, 2)}]]`;
}
