import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { RecintoLayout } from '../models';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

@Injectable({ providedIn: 'root' })
export class LayoutPersistenceService {
  exportToJson(layout: RecintoLayout, filename?: string): void {
    const json = JSON.stringify(layout, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    anchor.href = url;
    anchor.download = filename ?? `layout_${stamp}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  importFromJson(file: File): Observable<RecintoLayout> {
    return new Observable((subscriber) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result as string) as RecintoLayout;
          const validation = this.validateLayout(parsed);
          if (!validation.valid) {
            subscriber.error(new Error(validation.errors.join(' ')));
            return;
          }
          subscriber.next(parsed);
          subscriber.complete();
        } catch (e) {
          subscriber.error(e);
        }
      };
      reader.onerror = () => subscriber.error(reader.error);
      reader.readAsText(file);
    });
  }

  validateLayout(layout: RecintoLayout): ValidationResult {
    const errors: string[] = [];
    if (!layout.tenant_id) {
      errors.push('Falta tenant_id.');
    }
    if (!layout.nombre?.trim()) {
      errors.push('Falta nombre del recinto.');
    }
    if (!layout.canvas_meta?.pixels_per_meter || layout.canvas_meta.pixels_per_meter <= 0) {
      errors.push('El layout debe estar calibrado (pixels_per_meter > 0).');
    }
    const seatIds = new Set<string>();
    for (const zona of layout.zonas ?? []) {
      for (const fila of zona.filas ?? []) {
        for (const asiento of fila.asientos ?? []) {
          if (seatIds.has(asiento.asiento_id)) {
            errors.push(`ID duplicado: ${asiento.asiento_id}`);
          }
          seatIds.add(asiento.asiento_id);
        }
      }
      for (const mesa of zona.mesas ?? []) {
        for (const asiento of mesa.asientos ?? []) {
          if (seatIds.has(asiento.asiento_id)) {
            errors.push(`ID duplicado: ${asiento.asiento_id}`);
          }
          seatIds.add(asiento.asiento_id);
        }
      }
    }
    return { valid: errors.length === 0, errors };
  }

  createEmptyLayout(tenantId: string, nombre: string, width: number, height: number): RecintoLayout {
    return {
      tenant_id: tenantId,
      nombre,
      canvas_meta: {
        width,
        height,
        pixels_per_meter: 0,
        background: { opacity: 1 },
      },
      zonas: [],
    };
  }
}
