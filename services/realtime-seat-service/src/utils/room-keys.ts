/** Salas Socket.io multi-tenant (doc 01 §3–4). */

export function eventRoomKey(tenantId: string, eventoId: string): string {
  return `room:${tenantId}:${eventoId}`;
}

export function waitroomKey(tenantId: string, eventoId: string): string {
  return `waitroom:${tenantId}:${eventoId}`;
}

export function holdRedisKey(tenantId: string, eventoId: string, asientoId: string): string {
  return `hold:${tenantId}:${eventoId}:asiento:${asientoId}`;
}

export function sessionHoldsKey(sessionId: string): string {
  return `session_holds:${sessionId}`;
}
