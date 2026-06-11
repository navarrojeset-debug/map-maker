import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-range-slider',
  templateUrl: './range-slider.component.html',
  styleUrls: ['./range-slider.component.scss'],
})
export class RangeSliderComponent {
  @Input() label = '';
  @Input() min = 0;
  @Input() max = 100;
  @Input() step = 1;
  @Input() value = 0;
  @Input() unit = '%';
  @Output() valueChange = new EventEmitter<number>();

  onInput(event: Event): void {
    const raw = Number((event.target as HTMLInputElement).value);
    this.valueChange.emit(raw);
  }
}
