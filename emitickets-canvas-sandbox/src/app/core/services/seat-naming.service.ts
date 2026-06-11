import { Injectable } from '@angular/core';
import { NumberingMode } from '../models';

@Injectable({ providedIn: 'root' })
export class SeatNamingService {
  /** "Fila B" + inicio 1 → B-1, B-2… */
  buildSeatIds(
    prefix: string,
    start: number,
    count: number,
    mode: NumberingMode = 'consecutive'
  ): string[] {
    const code = this.normalizeRowPrefix(prefix);
    const ids: string[] = [];
    let n = start;
    for (let i = 0; i < count; i++) {
      ids.push(`${code}-${n}`);
      n = this.nextNumber(n, mode);
    }
    return ids;
  }

  /** "Mesa 15" → M15; sillas M15-S1… */
  parseMesaCode(displayName: string): string {
    const match = displayName.match(/(\d+)/);
    return match ? `M${match[1]}` : displayName.replace(/\s+/g, '');
  }

  buildMesaSeatIds(mesaCode: string, seatCount: number): string[] {
    return Array.from({ length: seatCount }, (_, i) => `${mesaCode}-S${i + 1}`);
  }

  private normalizeRowPrefix(prefix: string): string {
    const trimmed = prefix.trim();
    const match = trimmed.match(/(?:fila\s+)?([a-zA-Z])/i);
    return match ? match[1].toUpperCase() : trimmed.replace(/\s+/g, '');
  }

  private nextNumber(current: number, mode: NumberingMode): number {
    switch (mode) {
      case 'odd':
        return current + 2;
      case 'even':
        return current + 2;
      default:
        return current + 1;
    }
  }
}
