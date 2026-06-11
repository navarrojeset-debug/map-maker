/**
 * Contrato WebSocket alineado al microservicio `realtime-seat-service`.
 * Usado por el módulo de compra (NO por el diseñador — doc 03 §14).
 */

import type { SeatStatusRecord } from './evento-asientos-status.model';

// ─── Cliente → Servidor ───────────────────────────────────────────────────────

export interface WsRoomJoinPayload {
  tenant_id: string;
  evento_id: string;
  access_token: string;
}

export interface WsSeatActionPayload {
  tenant_id: string;
  evento_id: string;
  asiento_id: string;
}

// ─── Servidor → Cliente ─────────────────────────────────────────────────────

export interface WsRoomJoinedPayload {
  tenant_id: string;
  evento_id: string;
  layout_id: string;
  asientos: Record<string, SeatStatusRecord>;
  server_time: string;
  my_holds: string[];
}

export interface WsSeatStatusChangedPayload {
  tenant_id: string;
  evento_id: string;
  asiento_id: string;
  record: SeatStatusRecord;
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
  access_token: string;
}

/** Respuesta estándar de callbacks Socket.io (ack). */
export interface WsAckResponse<T = unknown> {
  ok: boolean;
  error?: string;
  record?: T;
}
