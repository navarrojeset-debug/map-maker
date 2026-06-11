import { Point2D } from './bezier.util';

/** Posiciones equidistantes sobre un círculo (mesas / banquetes). */
export function distributeRadial(
  centerX: number,
  centerY: number,
  radiusPx: number,
  seatCount: number,
  startAngleRad = -Math.PI / 2
): Point2D[] {
  if (seatCount <= 0) {
    return [];
  }
  const points: Point2D[] = [];
  for (let i = 0; i < seatCount; i++) {
    const angle = startAngleRad + (2 * Math.PI * i) / seatCount;
    points.push({
      x: centerX + radiusPx * Math.cos(angle),
      y: centerY + radiusPx * Math.sin(angle),
    });
  }
  return points;
}
