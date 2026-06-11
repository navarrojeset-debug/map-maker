/**
 * Contrato alineado a MongoDB `evento_asientos_status` (doc 01 §2.B)
 * y consumible por Angular vía WebSocket / REST snapshot.
 */

/** Estados persistidos y en vivo del asiento. */
export type SeatStatus = 'disponible' | 'hold' | 'vendido' | 'bloqueado';

export type SalesChannel =
  | 'web'
  | 'taquilla_fisica'
  | 'taquilla_online'
  | 'admin'
  | 'partner';

/** Subdocumento por asiento_id dentro de `evento_asientos_status.asientos`. */
export interface SeatStatusRecord {
  status: SeatStatus;
  /** Presente cuando status === 'hold'. */
  expires_at?: string;
  session_id?: string;
  /** Presente cuando status === 'vendido'. */
  canal?: SalesChannel;
  ticket_id?: string;
  updated_at?: string;
}

/** Documento MongoDB `evento_asientos_status`. */
export interface EventoAsientosStatusDoc {
  _id: string;
  tenant_id: string;
  evento_id: string;
  layout_id: string;
  asientos: Record<string, SeatStatusRecord>;
}

/** Payload almacenado en Redis bajo hold:{tenant}:{evento}:asiento:{id}. */
export interface RedisHoldPayload {
  session_id: string;
  socket_id: string;
  tenant_id: string;
  evento_id: string;
  asiento_id: string;
  created_at: string;
  expires_at: string;
}

// ─── WebSocket: eventos cliente → servidor ───────────────────────────────────

export interface WsRoomJoinPayload {
  tenant_id: string;
  evento_id: string;
  /** JWT firmado por Laravel o token de cola virtual (waitroom). */
  access_token: string;
}

export interface WsSeatHoldPayload {
  tenant_id: string;
  evento_id: string;
  asiento_id: string;
}

export interface WsSeatReleasePayload {
  tenant_id: string;
  evento_id: string;
  asiento_id: string;
}

// ─── WebSocket: eventos servidor → cliente ───────────────────────────────────

/** Snapshot inicial al unirse a la sala del evento. */
export interface WsRoomJoinedPayload {
  tenant_id: string;
  evento_id: string;
  layout_id: string;
  /** Mapa asiento_id → estado efectivo (Mongo + Redis holds activos). */
  asientos: Record<string, SeatStatusRecord>;
  server_time: string;
  /** Holds propios de esta sesión (para resaltar en UI). */
  my_holds: string[];
}

/** Broadcast incremental cuando cambia un solo asiento. */
export interface WsSeatStatusChangedPayload {
  tenant_id: string;
  evento_id: string;
  asiento_id: string;
  record: SeatStatusRecord;
  /** Origen del cambio para depuración / analytics. */
  source: 'hold' | 'release' | 'expire' | 'sold' | 'admin';
}

export interface WsSeatHoldRejectedPayload {
  tenant_id: string;
  evento_id: string;
  asiento_id: string;
  reason: 'already_held' | 'already_sold' | 'not_found' | 'unauthorized';
  message: string;
}

export interface WsWaitroomQueuedPayload {
  tenant_id: string;
  evento_id: string;
  position: number;
  estimated_wait_seconds: number;
}

export interface WsWaitroomAdmittedPayload {
  tenant_id: string;
  evento_id: string;
  /** JWT de corta duración para room:join. */
  access_token: string;
}

// ─── REST: API interna Laravel → Node ────────────────────────────────────────

export interface InternalMarkSoldBody {
  tenant_id: string;
  asiento_id: string;
  canal: SalesChannel;
  ticket_id: string;
}

export interface InternalBulkSoldBody {
  tenant_id: string;
  asientos: Array<{
    asiento_id: string;
    canal: SalesChannel;
    ticket_id: string;
  }>;
}

/** Respuesta REST pública para bootstrap del mapa de compra (Angular). */
export interface SeatMapBootstrapResponse {
  layout: {
    _id: string;
    tenant_id: string;
    nombre: string;
    canvas_meta: {
      width: number;
      height: number;
      pixels_per_meter: number;
      background?: { opacity: number; url?: string };
    };
    zonas: unknown[];
  };
  status: {
    evento_id: string;
    layout_id: string;
    asientos: Record<string, SeatStatusRecord>;
  };
}
