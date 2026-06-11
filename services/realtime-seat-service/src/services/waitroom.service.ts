import type { Server } from 'socket.io';
import { env } from '../config/env';
import { AuthTokenService } from './auth-token.service';
import { eventRoomKey, waitroomKey } from '../utils/room-keys';
import type { WsWaitroomAdmittedPayload, WsWaitroomQueuedPayload } from '../types/seat-status.types';

/**
 * Cola virtual perimetral (doc 01 §4).
 * Activa cuando room:{tenant}:{evento} supera ROOM_MAX_CONNECTIONS.
 */
export class WaitroomService {
  private readonly queues = new Map<string, string[]>();
  private intervalHandle: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly auth: AuthTokenService) {}

  startAdmissionLoop(io: Server): void {
    this.intervalHandle = setInterval(() => {
      for (const [key, queue] of this.queues.entries()) {
        if (queue.length === 0) continue;
        const batch = queue.splice(0, env.waitroomAdmitBatch);
        const [, tenantId, eventoId] = key.split(':');

        for (const socketId of batch) {
          const socket = io.sockets.sockets.get(socketId);
          if (!socket) continue;

          const token = this.auth.signWaitroomAdmission({
            sub: socket.data.userId ?? socketId,
            tenant_id: tenantId,
            evento_id: eventoId,
            session_id: socket.data.sessionId ?? socketId,
          });

          const payload: WsWaitroomAdmittedPayload = {
            tenant_id: tenantId,
            evento_id: eventoId,
            access_token: token,
          };
          socket.emit('waitroom:admitted', payload);
        }
      }
    }, env.waitroomAdmitIntervalMs);
  }

  enqueue(io: Server, tenantId: string, eventoId: string, socketId: string): void {
    const key = waitroomKey(tenantId, eventoId);
    const queue = this.queues.get(key) ?? [];
    queue.push(socketId);
    this.queues.set(key, queue);

    const socket = io.sockets.sockets.get(socketId);
    const payload: WsWaitroomQueuedPayload = {
      tenant_id: tenantId,
      evento_id: eventoId,
      position: queue.length,
      estimated_wait_seconds: Math.ceil(queue.length / env.waitroomAdmitBatch) * 60,
    };
    socket?.emit('waitroom:queued', payload);
    socket?.join(key);
  }

  shouldRedirectToWaitroom(io: Server, tenantId: string, eventoId: string): boolean {
    const room = io.sockets.adapter.rooms.get(eventRoomKey(tenantId, eventoId));
    const count = room?.size ?? 0;
    return count >= env.roomMaxConnections;
  }

  stop(): void {
    if (this.intervalHandle) clearInterval(this.intervalHandle);
  }
}
