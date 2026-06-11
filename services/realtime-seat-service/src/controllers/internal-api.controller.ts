import type { Request, Response } from 'express';
import type { Server } from 'socket.io';
import { z } from 'zod';
import type { MongoStatusService } from '../services/mongo-status.service';
import type { RedisHoldService } from '../services/redis-hold.service';
import { eventRoomKey } from '../utils/room-keys';
import { fail, ok } from '../utils/api-response';
import type { WsSeatStatusChangedPayload } from '../types/seat-status.types';

const markSoldSchema = z.object({
  tenant_id: z.string().min(1),
  asiento_id: z.string().min(1),
  canal: z.enum(['web', 'taquilla_fisica', 'taquilla_online', 'admin', 'partner']),
  ticket_id: z.string().min(1),
});

const bulkSoldSchema = z.object({
  tenant_id: z.string().min(1),
  asientos: z
    .array(
      z.object({
        asiento_id: z.string().min(1),
        canal: z.enum(['web', 'taquilla_fisica', 'taquilla_online', 'admin', 'partner']),
        ticket_id: z.string().min(1),
      }),
    )
    .min(1),
});

/**
 * API interna invocada por Laravel tras checkout exitoso (doc 01 §3.4).
 */
export class InternalApiController {
  constructor(
    private readonly io: Server,
    private readonly mongo: MongoStatusService,
    private readonly redis: RedisHoldService,
  ) {}

  markSold = async (req: Request, res: Response): Promise<void> => {
    const eventoId = req.params.eventoId;
    const parsed = markSoldSchema.safeParse(req.body);
    if (!parsed.success) {
      fail(res, 422, 'VALIDATION_ERROR', 'Payload inválido', parsed.error.flatten());
      return;
    }

    const { tenant_id, asiento_id, canal, ticket_id } = parsed.data;

    await this.redis.forceReleaseHold(tenant_id, eventoId, asiento_id);
    const record = await this.mongo.markSold(tenant_id, eventoId, asiento_id, {
      canal,
      ticket_id,
    });

    this.broadcastStatusChange(tenant_id, eventoId, asiento_id, record, 'sold');
    ok(res, { asiento_id, record });
  };

  bulkMarkSold = async (req: Request, res: Response): Promise<void> => {
    const eventoId = req.params.eventoId;
    const parsed = bulkSoldSchema.safeParse(req.body);
    if (!parsed.success) {
      fail(res, 422, 'VALIDATION_ERROR', 'Payload inválido', parsed.error.flatten());
      return;
    }

    const { tenant_id, asientos } = parsed.data;
    const results = [];

    for (const seat of asientos) {
      await this.redis.forceReleaseHold(tenant_id, eventoId, seat.asiento_id);
      const record = await this.mongo.markSold(tenant_id, eventoId, seat.asiento_id, {
        canal: seat.canal,
        ticket_id: seat.ticket_id,
      });
      this.broadcastStatusChange(tenant_id, eventoId, seat.asiento_id, record, 'sold');
      results.push({ asiento_id: seat.asiento_id, record });
    }

    ok(res, { sold: results });
  };

  releaseHold = async (req: Request, res: Response): Promise<void> => {
    const { eventoId, asientoId } = req.params;
    const tenantId = String(req.body.tenant_id ?? '');
    if (!tenantId) {
      fail(res, 422, 'VALIDATION_ERROR', 'tenant_id requerido');
      return;
    }

    await this.redis.forceReleaseHold(tenantId, eventoId, asientoId);

    const payload: WsSeatStatusChangedPayload = {
      tenant_id: tenantId,
      evento_id: eventoId,
      asiento_id: asientoId,
      record: { status: 'disponible' },
      source: 'release',
    };
    this.io.to(eventRoomKey(tenantId, eventoId)).emit('seat:status_changed', payload);
    ok(res, { released: true });
  };

  private broadcastStatusChange(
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
    this.io.to(eventRoomKey(tenantId, eventoId)).emit('seat:status_changed', payload);
  }
}
