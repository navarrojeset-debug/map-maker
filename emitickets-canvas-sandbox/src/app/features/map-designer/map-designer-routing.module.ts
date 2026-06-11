import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DesignerPageComponent } from './pages/designer-page/designer-page.component';
import { SeatsIoPreviewPageComponent } from './pages/seats-io-preview-page/seats-io-preview-page.component';

const routes: Routes = [
  {
    path: '',
    component: DesignerPageComponent,
  },
  {
    path: 'seats',
    component: SeatsIoPreviewPageComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MapDesignerRoutingModule {}
