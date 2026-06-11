import type { SeatStatus } from '../models/evento-asientos-status.model';

/**
 * Paleta de colores del plan arquitectónico (doc 01 §3):
 * disponible = verde, hold = amarillo, vendido = rojo.
 */
export const SEAT_STATUS_COLORS: Record<SeatStatus, string> = {
  disponible: '#22c55e',
  hold: '#eab308',
  vendido: '#ef4444',
  bloqueado: '#6b7280',
};

/** Color cuando el hold pertenece a la sesión actual (resaltado). */
export const SEAT_MY_HOLD_STROKE = '#ca8a04';

export function seatFillColor(
  status: SeatStatus,
  isMyHold: boolean,
): { fill: string; stroke?: string } {
  if (status === 'hold' && isMyHold) {
    return { fill: SEAT_STATUS_COLORS.hold, stroke: SEAT_MY_HOLD_STROKE };
  }
  return { fill: SEAT_STATUS_COLORS[status] };
}
