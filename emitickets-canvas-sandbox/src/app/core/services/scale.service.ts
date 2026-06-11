import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { CanvasMeta } from '../models';
import { lineLengthPx, metersToPx } from '../utils';

@Injectable({ providedIn: 'root' })
export class ScaleService {
  private readonly pixelsPerMeter$ = new BehaviorSubject<number>(0);
  private readonly isCalibrated$ = new BehaviorSubject<boolean>(false);
  private readonly locked$ = new BehaviorSubject<boolean>(false);

  readonly pixelsPerMeterChanges$ = this.pixelsPerMeter$.asObservable();
  readonly isCalibratedChanges$ = this.isCalibrated$.asObservable();
  readonly lockedChanges$ = this.locked$.asObservable();

  get pixelsPerMeter(): number {
    return this.pixelsPerMeter$.value;
  }

  get isCalibrated(): boolean {
    return this.isCalibrated$.value;
  }

  get isLocked(): boolean {
    return this.locked$.value;
  }

  lock(): void {
    this.locked$.next(true);
  }

  unlock(): void {
    this.locked$.next(false);
  }

  setCalibration(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    distanceMeters: number,
    canvasMeta: CanvasMeta
  ): CanvasMeta {
    if (distanceMeters <= 0) {
      throw new Error('La distancia en metros debe ser mayor que cero.');
    }
    const linePx = lineLengthPx(x1, y1, x2, y2);
    const ppm = linePx / distanceMeters;
    this.pixelsPerMeter$.next(ppm);
    this.isCalibrated$.next(true);
    this.unlock();
    return {
      ...canvasMeta,
      pixels_per_meter: ppm,
      background: {
        ...canvasMeta.background,
        opacity: canvasMeta.background?.opacity ?? 1,
        calibrationLine: { x1, y1, x2, y2 },
      },
    };
  }

  toPx(meters: number): number {
    return metersToPx(meters, this.pixelsPerMeter);
  }

  reset(): void {
    this.pixelsPerMeter$.next(0);
    this.isCalibrated$.next(false);
    this.unlock();
  }
}
