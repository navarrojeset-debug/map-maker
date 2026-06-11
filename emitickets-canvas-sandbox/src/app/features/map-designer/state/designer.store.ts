import { Injectable } from '@angular/core';
import { BehaviorSubject, combineLatest, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { LayoutPersistenceService } from '../../../core/services/layout-persistence.service';
import { ScaleService } from '../../../core/services/scale.service';
import {
  DesignerLifecycle,
  RecintoLayout,
  ToolMode,
} from '../../../core/models';

@Injectable()
export class DesignerStore {
  private readonly toolMode$ = new BehaviorSubject<ToolMode>('select');
  private readonly selectedIds$ = new BehaviorSubject<string[]>([]);
  private readonly activeZonaId$ = new BehaviorSubject<string | null>(null);
  private readonly lifecycle$ = new BehaviorSubject<DesignerLifecycle>('EMPTY');
  private readonly layout$ = new BehaviorSubject<RecintoLayout>(
    this.persistence.createEmptyLayout(
      environment.sandboxTenantId,
      'Nuevo recinto sandbox',
      environment.defaultCanvasWidth,
      environment.defaultCanvasHeight
    )
  );

  readonly toolModeChanges$ = this.toolMode$.asObservable();
  readonly selectedIdsChanges$ = this.selectedIds$.asObservable();
  readonly activeZonaIdChanges$ = this.activeZonaId$.asObservable();
  readonly lifecycleChanges$ = this.lifecycle$.asObservable();
  readonly layoutChanges$ = this.layout$.asObservable();

  readonly isCalibrated$ = combineLatest([
    this.layout$,
    this.scale.isCalibratedChanges$,
  ]).pipe(
    map(([layout, calibrated]) => calibrated && layout.canvas_meta.pixels_per_meter > 0)
  );

  constructor(
    private readonly scale: ScaleService,
    private readonly persistence: LayoutPersistenceService
  ) {}

  get layout(): RecintoLayout {
    return this.layout$.value;
  }

  get toolMode(): ToolMode {
    return this.toolMode$.value;
  }

  get lifecycle(): DesignerLifecycle {
    return this.lifecycle$.value;
  }

  setToolMode(mode: ToolMode): void {
    if (!this.scale.isCalibrated && mode !== 'select' && mode !== 'calibrate') {
      return;
    }
    this.toolMode$.next(mode);
  }

  setSelectedIds(ids: string[]): void {
    this.selectedIds$.next(ids);
  }

  setActiveZonaId(zonaId: string | null): void {
    this.activeZonaId$.next(zonaId);
  }

  patchLayout(updater: (current: RecintoLayout) => RecintoLayout): void {
    this.layout$.next(updater(this.layout));
  }

  setLayout(layout: RecintoLayout): void {
    this.layout$.next(layout);
    if (layout.canvas_meta.pixels_per_meter > 0) {
      this.lifecycle$.next('CALIBRATED');
    } else if (layout.canvas_meta.background?.dataUrl) {
      this.lifecycle$.next('CALIBRATION_REQUIRED');
    } else {
      this.lifecycle$.next('EMPTY');
    }
  }

  onBackgroundLoaded(dataUrl: string): void {
    this.patchLayout((layout) => ({
      ...layout,
      canvas_meta: {
        ...layout.canvas_meta,
        background: {
          ...layout.canvas_meta.background,
          dataUrl,
          opacity: layout.canvas_meta.background?.opacity ?? 1,
        },
      },
    }));
    this.lifecycle$.next('CALIBRATION_REQUIRED');
    this.setToolMode('calibrate');
    this.scale.lock();
  }

  onCalibrationComplete(meta: RecintoLayout['canvas_meta']): void {
    this.patchLayout((layout) => ({
      ...layout,
      canvas_meta: meta,
    }));
    this.lifecycle$.next('EDITING');
    this.setToolMode('select');
  }

  setBackgroundOpacity(opacity: number): void {
    const clamped = Math.min(1, Math.max(0, opacity));
    this.patchLayout((layout) => ({
      ...layout,
      canvas_meta: {
        ...layout.canvas_meta,
        background: {
          ...layout.canvas_meta.background,
          opacity: clamped,
        },
      },
    }));
  }

  exportLayout(): void {
    this.persistence.exportToJson(this.layout);
  }
}
