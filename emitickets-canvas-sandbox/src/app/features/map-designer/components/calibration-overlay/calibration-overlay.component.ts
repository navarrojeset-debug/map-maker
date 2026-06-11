import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import { CanvasMeta } from '../../../../core/models';
import { ScaleService } from '../../../../core/services/scale.service';

interface CalibrationDraft {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

@Component({
  selector: 'app-calibration-overlay',
  templateUrl: './calibration-overlay.component.html',
  styleUrls: ['./calibration-overlay.component.scss'],
})
export class CalibrationOverlayComponent implements OnInit, OnDestroy {
  @Input() active = false;
  @Input() canvasMeta!: CanvasMeta;
  @Output() calibrationConfirmed = new EventEmitter<CanvasMeta>();

  draft: CalibrationDraft | null = null;
  metersInput = '';
  showMetersPrompt = false;
  private pointerDown = false;

  constructor(private readonly scale: ScaleService) {}

  ngOnInit(): void {
    if (this.active) {
      this.scale.lock();
    }
  }

  ngOnDestroy(): void {
    this.scale.unlock();
  }

  onPointerDown(event: PointerEvent): void {
    if (!this.active) {
      return;
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    this.draft = { x1: x, y1: y, x2: x, y2: y };
    this.pointerDown = true;
    this.showMetersPrompt = false;
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.active || !this.pointerDown || !this.draft) {
      return;
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.draft = {
      ...this.draft,
      x2: event.clientX - rect.left,
      y2: event.clientY - rect.top,
    };
  }

  onPointerUp(): void {
    if (!this.active || !this.draft) {
      return;
    }
    this.pointerDown = false;
    const length = Math.hypot(
      this.draft.x2 - this.draft.x1,
      this.draft.y2 - this.draft.y1
    );
    if (length > 4) {
      this.showMetersPrompt = true;
    }
  }

  confirmMeters(): void {
    if (!this.draft) {
      return;
    }
    const meters = Number(this.metersInput);
    if (!meters || meters <= 0) {
      return;
    }
    const meta = this.scale.setCalibration(
      this.draft.x1,
      this.draft.y1,
      this.draft.x2,
      this.draft.y2,
      meters,
      this.canvasMeta
    );
    this.calibrationConfirmed.emit(meta);
    this.draft = null;
    this.showMetersPrompt = false;
    this.metersInput = '';
  }

  cancel(): void {
    this.draft = null;
    this.showMetersPrompt = false;
    this.metersInput = '';
  }
}
