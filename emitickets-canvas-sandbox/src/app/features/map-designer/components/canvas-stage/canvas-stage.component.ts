import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import Konva from 'konva';
import { RecintoLayout } from '../../../../core/models';

/**
 * Wrapper imperativo del Konva Stage (Angular 14 — sin ng2-konva por peer deps).
 * Capas: fondo → estructura → interactiva → overlay.
 */
@Component({
  selector: 'app-canvas-stage',
  templateUrl: './canvas-stage.component.html',
  styleUrls: ['./canvas-stage.component.scss'],
})
export class CanvasStageComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('stageHost', { static: true }) stageHost!: ElementRef<HTMLDivElement>;

  @Input() layout!: RecintoLayout;

  private stage?: Konva.Stage;
  private backgroundLayer?: Konva.Layer;
  private structureLayer?: Konva.Layer;
  private interactiveLayer?: Konva.Layer;
  private overlayLayer?: Konva.Layer;
  private resizeObserver?: ResizeObserver;
  private backgroundImageNode?: Konva.Image;

  ngAfterViewInit(): void {
    this.initStage();
    this.resizeObserver = new ResizeObserver(() => this.fitStageToContainer());
    this.resizeObserver.observe(this.stageHost.nativeElement);
    this.fitStageToContainer();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['layout'] && this.stage) {
      this.syncFromLayout();
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.stage?.destroy();
  }

  getOverlayLayer(): Konva.Layer | undefined {
    return this.overlayLayer;
  }

  getStage(): Konva.Stage | undefined {
    return this.stage;
  }

  private initStage(): void {
    const { width, height } = this.layout.canvas_meta;
    this.stage = new Konva.Stage({
      container: this.stageHost.nativeElement,
      width,
      height,
    });
    this.backgroundLayer = new Konva.Layer({ listening: false });
    this.structureLayer = new Konva.Layer({ listening: false });
    this.interactiveLayer = new Konva.Layer();
    this.overlayLayer = new Konva.Layer();
    this.stage.add(
      this.backgroundLayer,
      this.structureLayer,
      this.interactiveLayer,
      this.overlayLayer
    );
    this.syncFromLayout();
  }

  private syncFromLayout(): void {
    if (!this.backgroundLayer || !this.stage) {
      return;
    }
    const meta = this.layout.canvas_meta;
    this.stage.width(meta.width);
    this.stage.height(meta.height);
    this.renderBackground();
    this.fitStageToContainer();
  }

  private renderBackground(): void {
    if (!this.backgroundLayer) {
      return;
    }
    const bg = this.layout.canvas_meta.background;
    this.backgroundImageNode?.destroy();
    this.backgroundImageNode = undefined;
    if (!bg?.dataUrl) {
      this.backgroundLayer.batchDraw();
      return;
    }
    const image = new Image();
    image.onload = () => {
      this.backgroundImageNode = new Konva.Image({
        image,
        x: 0,
        y: 0,
        width: this.layout.canvas_meta.width,
        height: this.layout.canvas_meta.height,
        opacity: bg.opacity ?? 1,
        listening: false,
      });
      this.backgroundLayer!.add(this.backgroundImageNode);
      this.backgroundLayer!.batchDraw();
    };
    image.src = bg.dataUrl;
  }

  private fitStageToContainer(): void {
    if (!this.stage) {
      return;
    }
    const container = this.stageHost.nativeElement;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw === 0 || ch === 0) {
      return;
    }
    const { width, height } = this.layout.canvas_meta;
    const scale = Math.min(cw / width, ch / height);
    this.stage.scale({ x: scale, y: scale });
    const offsetX = (cw - width * scale) / 2;
    const offsetY = (ch - height * scale) / 2;
    this.stage.position({ x: offsetX, y: offsetY });
    this.stage.batchDraw();
  }
}
