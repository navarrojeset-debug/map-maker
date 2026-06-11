import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  { path: '', redirectTo: 'designer', pathMatch: 'full' },
  {
    path: 'designer',
    loadChildren: () =>
      import('./features/map-designer/map-designer.module').then(
        (m) => m.MapDesignerModule
      ),
  },
  { path: '**', redirectTo: 'designer' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
