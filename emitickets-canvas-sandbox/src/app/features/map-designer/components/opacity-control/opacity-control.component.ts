import { Component, Input } from '@angular/core';
import { DesignerStore } from '../../state/designer.store';

@Component({
  selector: 'app-opacity-control',
  templateUrl: './opacity-control.component.html',
  styleUrls: ['./opacity-control.component.scss'],
})
export class OpacityControlComponent {
  @Input() disabled = false;

  constructor(public readonly store: DesignerStore) {}

  get opacityPercent(): number {
    const opacity = this.store.layout.canvas_meta.background?.opacity ?? 1;
    return Math.round(opacity * 100);
  }

  onOpacityChange(percent: number): void {
    this.store.setBackgroundOpacity(percent / 100);
  }
}
