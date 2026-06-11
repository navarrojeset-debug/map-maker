import type Konva from 'konva';
import { seatFillColor } from '../config/seat-status-colors';
import type { SeatStatusMap } from '../models/evento-asientos-status.model';

/**
 * Aplica colores de estado a nodos Konva del canvas de compra.
 * Los nodos deben tener attr `asiento_id` (mismo contrato que el diseñador).
 */
export function applySeatStatusToLayer(
  layer: Konva.Layer,
  statusMap: SeatStatusMap,
  myHolds: readonly string[],
): void {
  layer.find('Circle').forEach((node) => {
    const shape = node as Konva.Circle;
    const asientoId = shape.getAttr('asiento_id') as string | undefined;
    if (!asientoId) return;

    const record = statusMap[asientoId];
    const status = record?.status ?? 'disponible';
    const isMyHold = myHolds.includes(asientoId);
    const colors = seatFillColor(status, isMyHold);

    shape.fill(colors.fill);
    if (colors.stroke) {
      shape.stroke(colors.stroke);
      shape.strokeWidth(2);
    } else {
      shape.strokeWidth(0);
    }
  });

  layer.batchDraw();
}
