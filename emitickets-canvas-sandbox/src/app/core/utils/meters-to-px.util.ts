export function metersToPx(meters: number, pixelsPerMeter: number): number {
  return meters * pixelsPerMeter;
}

export function pxToMeters(pixels: number, pixelsPerMeter: number): number {
  if (pixelsPerMeter <= 0) {
    return 0;
  }
  return pixels / pixelsPerMeter;
}

export function lineLengthPx(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}
