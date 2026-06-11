import type { SeatsIoCategoryConfig } from '../models/seats-io.model';

/**
 * Categorías del recinto (imagen adjunta):
 * - Azul inferior  → VIP
 * - Amarillo medio → Plata
 * - Rosa/rojo arco → Bronce
 * - Gris inferior  → Escenario (no vendible; definido en el chart de Seats.io)
 *
 * Las claves deben coincidir con las categorías del evento en Seats.io.
 */
export const SEATS_IO_CATEGORIES: readonly SeatsIoCategoryConfig[] = [
  { key: 'vip', label: 'VIP', color: '#4A90D9', price: 150 },
  { key: 'plata', label: 'Plata', color: '#EAB308', price: 100 },
  { key: 'bronce', label: 'Bronce', color: '#E879A9', price: 60 },
] as const;

/** Colores de override por estado Emitickets (doc 01 §3). */
export const SEATS_IO_STATUS_OVERRIDE_COLORS: Record<string, string> = {
  hold: '#CA8A04',
  vendido: '#EF4444',
  bloqueado: '#6B7280',
};

export function buildSeatsIoPricing(): Array<{ category: string; price: number }> {
  return SEATS_IO_CATEGORIES.map((c) => ({ category: c.key, price: c.price }));
}
