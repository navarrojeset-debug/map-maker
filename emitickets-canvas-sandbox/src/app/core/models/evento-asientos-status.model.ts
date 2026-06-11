/**
 * Contrato MongoDB `evento_asientos_status` (doc 01 §2.B).
 * Los asiento_id deben coincidir con los exportados por el diseñador
 * (`RecintoLayout` / `AsientoNode.asiento_id` — doc 03 §2).
 */

export type SeatStatus = 'disponible' | 'hold' | 'vendido' | 'bloqueado';

export type SalesChannel =
  | 'web'
  | 'taquilla_fisica'
  | 'taquilla_online'
  | 'admin'
  | 'partner';

/** Estado de un asiento en runtime de venta. */
export interface SeatStatusRecord {
  status: SeatStatus;
  expires_at?: string;
  session_id?: string;
  canal?: SalesChannel;
  ticket_id?: string;
  updated_at?: string;
}

/** Documento persistido en MongoDB. */
export interface EventoAsientosStatus {
  _id: string;
  tenant_id: string;
  evento_id: string;
  layout_id: string;
  asientos: Record<string, SeatStatusRecord>;
}

/** Mapa en memoria optimizado para lookup O(1) en el canvas de compra. */
export type SeatStatusMap = Readonly<Record<string, SeatStatusRecord>>;
