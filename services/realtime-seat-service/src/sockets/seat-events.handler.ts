import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { env } from '../config/env';
import type { AuthTokenService } from '../services/auth-token.service';
import type { MongoStatusService } from '../services/mongo-status.service';
import type { RedisHoldService } from '../services/redis-hold.service';
import type { SeatStatusMergeService } from '../services/seat-status-merge.service';
import type { WaitroomService } from '../services/waitroom.service';
import { extractSeatIdsFromLayout } from '../utils/layout-seats';
import { eventRoomKey } from '../utils/room-keys';
import type {
  RedisHoldPayload,
  WsRoomJoinedPayload,
  WsSeatHoldRejectedPayload,
  WsSeatStatusChangedPayload,
} from '../types/seat-status.types';

const roomJoinSchema = z.object({
  tenant_id: z.string().min(1),
  evento_id: z.string().min(1),
  access_token: z.string().min(1),
});

const seatActionSchema = z.object({
  tenant_id: z.string().min(1),
  evento_id: z.string().min(1),
  asiento_id: z.string().min(1),
});

/**
 * Registra todos los eventos WebSocket del flujo de asientos.
 *
 * Cliente → Servidor: room:join | seat:hold | seat:release
 * Servidor → Cliente: room:joined | seat:status_changed | seat:hold_rejected
 */
export function registerSeatSocketHandlers(
  io: Server,
  deps: {
    auth: AuthTokenService;
    mongo: MongoStatusService;
    redis: RedisHoldService;
    merge: SeatStatusMergeService;
    waitroom: WaitroomService;
  },
): void {
  const { auth, mongo, redis, merge, waitroom } = deps;

  io.on('connection', (socket: Socket) => {
    socket.on('room:join', async (raw, ack?: (response: unknown) => void) => {
      const parsed = roomJoinSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'INVALID_PAYLOAD' });
        return;
      }

      const { tenant_id, evento_id, access_token } = parsed.data;

      try {
        const claims = auth.verify(access_token);
        if (claims.tenant_id !== tenant_id || claims.evento_id !== evento_id) {
          ack?.({ ok: false, error: 'TOKEN_SCOPE_MISMATCH' });
          return;
        }

        socket.data.sessionId = claims.session_id;
        socket.data.tenantId = tenant_id;
        socket.data.eventoId = evento_id;

        if (waitroom.shouldRedirectToWaitroom(io, tenant_id, evento_id)) {
          waitroom.enqueue(io, tenant_id, evento_id, socket.id);
          ack?.({ ok: false, error: 'WAITROOM_REQUIRED' });
          return;
        }

        await joinEventRoom(socket, io, mongo, merge, redis, tenant_id, evento_id, claims.session_id);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'INVALID_TOKEN' });
      }
    });

    socket.on('seat:hold', async (raw, ack?: (response: unknown) => void) => {
      const parsed = seatActionSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'INVALID_PAYLOAD' });
        return;
      }

      const { tenant_id, evento_id, asiento_id } = parsed.data;
      const sessionId = socket.data.sessionId as string | undefined;
      if (!sessionId || socket.data.tenantId !== tenant_id) {
        ack?.({ ok: false, error: 'UNAUTHORIZED' });
        return;
      }

      const persisted = await mongo.getPersistedSeat(tenant_id, evento_id, asiento_id);
      if (persisted?.status === 'vendido' || persisted?.status === 'bloqueado') {
        const rejected: WsSeatHoldRejectedPayload = {
          tenant_id,
          evento_id,
          asiento_id,
          reason: 'already_sold',
          message: 'Asiento no disponible',
        };
        socket.emit('seat:hold_rejected', rejected);
        ack?.({ ok: false, ...rejected });
        return;
      }

      const existing = await redis.getHold(tenant_id, evento_id, asiento_id);
      if (existing && existing.session_id !== sessionId) {
        const rejected: WsSeatHoldRejectedPayload = {
          tenant_id,
          evento_id,
          asiento_id,
          reason: 'already_held',
          message: 'Asiento no disponible',
        };
        socket.emit('seat:hold_rejected', rejected);
        ack?.({ ok: false, ...rejected });
        return;
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + env.holdTtlSeconds * 1000);
      const holdPayload: RedisHoldPayload = {
        session_id: sessionId,
        socket_id: socket.id,
        tenant_id,
        evento_id,
        asiento_id,
        created_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      };

      const acquired = await redis.tryAcquireHold(holdPayload);
      if (!acquired) {
        const rejected: WsSeatHoldRejectedPayload = {
          tenant_id,
          evento_id,
          asiento_id,
          reason: 'already_held',
          message: 'Asiento no disponible',
        };
        socket.emit('seat:hold_rejected', rejected);
        ack?.({ ok: false, ...rejected });
        return;
      }

      const record = {
        status: 'hold' as const,
        expires_at: expiresAt.toISOString(),
        session_id: sessionId,
        updated_at: now.toISOString(),
      };

      broadcastStatus(io, tenant_id, evento_id, asiento_id, record, 'hold');
      ack?.({ ok: true, record });
    });

    socket.on('seat:release', async (raw, ack?: (response: unknown) => void) => {
      const parsed = seatActionSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'INVALID_PAYLOAD' });
        return;
      }

      const { tenant_id, evento_id, asiento_id } = parsed.data;
      const sessionId = socket.data.sessionId as string | undefined;
      if (!sessionId) {
        ack?.({ ok: false, error: 'UNAUTHORIZED' });
        return;
      }

      const released = await redis.releaseHold(tenant_id, evento_id, asiento_id, sessionId);
      if (!released) {
        ack?.({ ok: false, error: 'NOT_OWNER' });
        return;
      }

      broadcastStatus(io, tenant_id, evento_id, asiento_id, { status: 'disponible' }, 'release');
      ack?.({ ok: true });
    });

    socket.on('disconnect', async () => {
      const sessionId = socket.data.sessionId as string | undefined;
      if (!sessionId) return;

      const holds = await redis.listSessionHolds(sessionId);
      const tenantId = socket.data.tenantId as string | undefined;
      const eventoId = socket.data.eventoId as string | undefined;
      if (!tenantId || !eventoId) return;

      for (const asientoId of holds) {
        await redis.releaseHold(tenantId, eventoId, asientoId, sessionId);
        broadcastStatus(io, tenantId, eventoId, asientoId, { status: 'disponible' }, 'release');
      }
    });
  });

  redis.enableExpiryNotifications((expiredKey) => {
    const parts = expiredKey.split(':');
    if (parts.length < 6) return;
    const [, tenantId, eventoId, , , asientoId] = parts;
    broadcastStatus(io, tenantId, eventoId, asientoId, { status: 'disponible' }, 'expire');
  });
}

async function joinEventRoom(
  socket: Socket,
  io: Server,
  mongo: MongoStatusService,
  merge: SeatStatusMergeService,
  redis: RedisHoldService,
  tenantId: string,
  eventoId: string,
  sessionId: string,
): Promise<void> {
  const statusDoc = await mongo.getStatusDoc(tenantId, eventoId);
  if (!statusDoc) {
    socket.emit('error', { code: 'EVENT_NOT_FOUND' });
    return;
  }

  const layout = await mongo.getLayout(statusDoc.layout_id, tenantId);
  const seatIds = layout ? extractSeatIdsFromLayout(layout) : Object.keys(statusDoc.asientos);
  const asientos = await merge.buildEffectiveMap(tenantId, eventoId, seatIds);
  const myHolds = await redis.listSessionHolds(sessionId);

  const room = eventRoomKey(tenantId, eventoId);
  await socket.join(room);

  const payload: WsRoomJoinedPayload = {
    tenant_id: tenantId,
    evento_id: eventoId,
    layout_id: statusDoc.layout_id,
    asientos,
    server_time: new Date().toISOString(),
    my_holds: myHolds,
  };

  socket.emit('room:joined', payload);
}

function broadcastStatus(
  io: Server,
  tenantId: string,
  eventoId: string,
  asientoId: string,
  record: WsSeatStatusChangedPayload['record'],
  source: WsSeatStatusChangedPayload['source'],
): void {
  const payload: WsSeatStatusChangedPayload = {
    tenant_id: tenantId,
    evento_id: eventoId,
    asiento_id: asientoId,
    record,
    source,
  };
  io.to(eventRoomKey(tenantId, eventoId)).emit('seat:status_changed', payload);
}
