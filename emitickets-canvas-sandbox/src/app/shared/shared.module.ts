import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileInputComponent } from './ui/file-input/file-input.component';
import { RangeSliderComponent } from './ui/range-slider/range-slider.component';

@NgModule({
  declarations: [FileInputComponent, RangeSliderComponent],
  imports: [CommonModule],
  exports: [FileInputComponent, RangeSliderComponent],
})
export class SharedModule {}
