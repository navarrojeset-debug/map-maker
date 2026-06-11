import { Component } from '@angular/core';
import { environment } from '../../../../../environments/environment';
import { LayoutPersistenceService } from '../../../../core/services/layout-persistence.service';
import { DesignerStore } from '../../state/designer.store';

const IMAGE_MIME = /^image\/(jpeg|png|jpg)$/i;

@Component({
  selector: 'app-designer-page',
  templateUrl: './designer-page.component.html',
  styleUrls: ['./designer-page.component.scss'],
})
export class DesignerPageComponent {
  importError: string | null = null;

  constructor(
    public readonly store: DesignerStore,
    private readonly persistence: LayoutPersistenceService
  ) {}

  get showCalibration(): boolean {
    return this.store.toolMode === 'calibrate';
  }

  get hasBackground(): boolean {
    return !!this.store.layout.canvas_meta.background?.dataUrl;
  }

  onBackgroundFile(file: File): void {
    this.importError = null;
    if (!IMAGE_MIME.test(file.type)) {
      this.importError = 'Solo se permiten imágenes .jpg o .png.';
      return;
    }
    if (file.size > environment.maxBackgroundImageBytes) {
      this.importError = 'La imagen supera el tamaño máximo (10 MB).';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      this.store.onBackgroundLoaded(dataUrl);
    };
    reader.readAsDataURL(file);
  }

  onImportLayout(file: File): void {
    this.importError = null;
    this.persistence.importFromJson(file).subscribe({
      next: (layout) => this.store.setLayout(layout),
      error: (err: Error) => {
        this.importError = err.message ?? 'No se pudo importar el JSON.';
      },
    });
  }

  onCalibrationConfirmed(meta: typeof this.store.layout.canvas_meta): void {
    this.store.onCalibrationComplete(meta);
  }

  exportLayout(): void {
    this.store.exportLayout();
  }
}
