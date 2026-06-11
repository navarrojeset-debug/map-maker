import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { MapDesignerRoutingModule } from './map-designer-routing.module';
import { DesignerStore } from './state/designer.store';
import { DesignerPageComponent } from './pages/designer-page/designer-page.component';
import { SeatsIoPreviewPageComponent } from './pages/seats-io-preview-page/seats-io-preview-page.component';
import { CanvasStageComponent } from './components/canvas-stage/canvas-stage.component';
import { ToolbarComponent } from './components/toolbar/toolbar.component';
import { PropertiesPanelComponent } from './components/properties-panel/properties-panel.component';
import { CalibrationOverlayComponent } from './components/calibration-overlay/calibration-overlay.component';
import { OpacityControlComponent } from './components/opacity-control/opacity-control.component';
import { SeatsIoChartComponent } from './components/seats-io-chart/seats-io-chart.component';

@NgModule({
  declarations: [
    DesignerPageComponent,
    SeatsIoPreviewPageComponent,
    CanvasStageComponent,
    ToolbarComponent,
    PropertiesPanelComponent,
    CalibrationOverlayComponent,
    OpacityControlComponent,
    SeatsIoChartComponent,
  ],
  imports: [CommonModule, FormsModule, SharedModule, MapDesignerRoutingModule],
  providers: [DesignerStore],
})
export class MapDesignerModule {}
