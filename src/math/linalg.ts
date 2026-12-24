/**
 * Pure 2D Linear Algebra & Computational Geometry utilities.
 * Completely decoupled from React, DOM, and HTML5 Canvas rendering.
 */

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

/**
 * 2x2 Matrix in row-major order:
 * | a  b |
 * | c  d |
 */
export interface Mat2 {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
}

export interface Rect2D {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export type TransformId = 'identity' | 'rot90' | 'reflectY';

export interface LinearTransformSpec {
  readonly id: TransformId;
  readonly label: string;
  readonly shortSymbol: string;
  readonly description: string;
  readonly matrix: Mat2;
}

export const ZERO_VEC: Vec2 = { x: 0, y: 0 };
export const BASIS_E1: Vec2 = { x: 1, y: 0 };
export const BASIS_E2: Vec2 = { x: 0, y: 1 };

export const MAT2_IDENTITY: Mat2 = { a: 1, b: 0, c: 0, d: 1 };
export const MAT2_ROT90_CCW: Mat2 = { a: 0, b: -1, c: 1, d: 0 };
export const MAT2_REFLECT_X: Mat2 = { a: 1, b: 0, c: 0, d: -1 };
export const MAT2_REFLECT_Y: Mat2 = { a: -1, b: 0, c: 0, d: 1 };

export const STAGE3_TRANSFORMS: readonly LinearTransformSpec[] = [
  {
    id: 'identity',
    label: '恒等変換 I',
    shortSymbol: 'I',
    description: 'ベクトルをそのまま適用',
    matrix: MAT2_IDENTITY,
  },
  {
    id: 'rot90',
    label: '90°回転 R₉₀',
    shortSymbol: 'R₉₀',
    description: '反時計回りに90°回転 (-y, x)',
    matrix: MAT2_ROT90_CCW,
  },
  {
    id: 'reflectY',
    label: '鏡映（符号反転）M',
    shortSymbol: 'M',
    description: 'y軸対称にx成分を反転 (-x, y)',
    matrix: MAT2_REFLECT_Y,
  },
];

export function getTransformSpec(id: TransformId): LinearTransformSpec {
  return STAGE3_TRANSFORMS.find((t) => t.id === id) ?? STAGE3_TRANSFORMS[0];
}

export function vec(x: number, y: number): Vec2 {
  return { x: normalizeZero(x), y: normalizeZero(y) };
}

export function normalizeZero(n: number): number {
  return Math.abs(n) < 1e-9 ? 0 : n;
}

export function roundTo(n: number, digits = 3): number {
  const factor = 10 ** digits;
  return normalizeZero(Math.round(n * factor) / factor);
}

export function add(u: Vec2, v: Vec2): Vec2 {
  return vec(u.x + v.x, u.y + v.y);
}

export function sub(u: Vec2, v: Vec2): Vec2 {
  return vec(u.x - v.x, u.y - v.y);
}

export function scale(v: Vec2, k: number): Vec2 {
  return vec(v.x * k, v.y * k);
}

export function neg(v: Vec2): Vec2 {
  return vec(-v.x, -v.y);
}

export function dot(u: Vec2, v: Vec2): number {
  return u.x * v.x + u.y * v.y;
}

export function normSq(v: Vec2): number {
  return v.x * v.x + v.y * v.y;
}

export function norm(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function distance(u: Vec2, v: Vec2): number {
  return Math.hypot(u.x - v.x, u.y - v.y);
}

export function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return vec(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
}

export function decompose(v: Vec2): { readonly vx: Vec2; readonly vy: Vec2 } {
  return {
    vx: vec(v.x, 0),
    vy: vec(0, v.y),
  };
}

export function mulMatVec(m: Mat2, v: Vec2): Vec2 {
  return vec(m.a * v.x + m.b * v.y, m.c * v.x + m.d * v.y);
}

export function mulMatMat(m1: Mat2, m2: Mat2): Mat2 {
  return {
    a: normalizeZero(m1.a * m2.a + m1.b * m2.c),
    b: normalizeZero(m1.a * m2.b + m1.b * m2.d),
    c: normalizeZero(m1.c * m2.a + m1.d * m2.c),
    d: normalizeZero(m1.c * m2.b + m1.d * m2.d),
  };
}

export function detMat2(m: Mat2): number {
  return normalizeZero(m.a * m.d - m.b * m.c);
}

export function isWithinTolerance(a: Vec2, b: Vec2, tolerance = 1e-3): boolean {
  return distance(a, b) <= tolerance;
}

export function pointInRect(p: Vec2, r: Rect2D, margin = 0): boolean {
  return (
    p.x >= r.minX - margin &&
    p.x <= r.maxX + margin &&
    p.y >= r.minY - margin &&
    p.y <= r.maxY + margin
  );
}

export function isInsideBounds(p: Vec2, bounds: Rect2D, margin = 0): boolean {
  return (
    p.x >= bounds.minX + margin &&
    p.x <= bounds.maxX - margin &&
    p.y >= bounds.minY + margin &&
    p.y <= bounds.maxY - margin
  );
}

/**
 * Liang-Barsky line segment vs AABB intersection test.
 * Returns the first hit parameter t in [0, 1], or null if no intersection.
 */
export function segmentRectHitT(
  p0: Vec2,
  p1: Vec2,
  rect: Rect2D,
  expand = 0
): number | null {
  const minX = rect.minX - expand;
  const maxX = rect.maxX + expand;
  const minY = rect.minY - expand;
  const maxY = rect.maxY + expand;

  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;

  let tMin = 0;
  let tMax = 1;

  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-12) {
      return q >= 0;
    }
    const r = q / p;
    if (p < 0) {
      if (r > tMax) return false;
      if (r > tMin) tMin = r;
    } else {
      if (r < tMin) return false;
      if (r < tMax) tMax = r;
    }
    return true;
  };

  if (
    clip(-dx, p0.x - minX) &&
    clip(dx, maxX - p0.x) &&
    clip(-dy, p0.y - minY) &&
    clip(dy, maxY - p0.y)
  ) {
    if (tMin <= tMax) {
      return tMin;
    }
  }
  return null;
}

export function formatNum(n: number, maxDecimals = 2): string {
  const clean = roundTo(n, maxDecimals);
  return Number.isInteger(clean) ? String(clean) : clean.toFixed(maxDecimals).replace(/0+$/, '').replace(/\.$/, '');
}

export function formatVec(v: Vec2, maxDecimals = 2): string {
  return `(${formatNum(v.x, maxDecimals)}, ${formatNum(v.y, maxDecimals)})`;
}
