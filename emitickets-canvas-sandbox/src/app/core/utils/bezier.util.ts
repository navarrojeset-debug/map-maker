import { BezierGuide } from '../models';

export interface Point2D {
  x: number;
  y: number;
}

/** Punto sobre Bézier cuadrática B(t) = (1-t)²P0 + 2(1-t)tP1 + t²P2 */
export function quadraticBezierPoint(guide: BezierGuide, t: number): Point2D {
  const { p0, p1, p2 } = guide;
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

/** Distribución uniforme por parámetro t (Hito 1 — arco por longitud en iteración posterior). */
export function distributeOnQuadraticBezier(guide: BezierGuide, count: number): Point2D[] {
  if (count <= 0) {
    return [];
  }
  if (count === 1) {
    return [quadraticBezierPoint(guide, 0)];
  }
  const points: Point2D[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    points.push(quadraticBezierPoint(guide, t));
  }
  return points;
}
