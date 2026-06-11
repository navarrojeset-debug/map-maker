import { Component } from '@angular/core';
import { DesignerStore } from '../../state/designer.store';

@Component({
  selector: 'app-properties-panel',
  templateUrl: './properties-panel.component.html',
  styleUrls: ['./properties-panel.component.scss'],
})
export class PropertiesPanelComponent {
  constructor(public readonly store: DesignerStore) {}

  get layoutName(): string {
    return this.store.layout.nombre;
  }

  onNameChange(value: string): void {
    this.store.patchLayout((layout) => ({ ...layout, nombre: value }));
  }
}
