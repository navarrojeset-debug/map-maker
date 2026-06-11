import type { RedisHoldService } from './redis-hold.service';
import type { MongoStatusService } from './mongo-status.service';
import type { SeatStatusRecord } from '../types/seat-status.types';

/**
 * Combina MongoDB (vendido/bloqueado) con holds activos en Redis
 * para producir el snapshot que Angular consume al unirse a la sala.
 */
export class SeatStatusMergeService {
  constructor(
    private readonly mongo: MongoStatusService,
    private readonly redis: RedisHoldService,
  ) {}

  async buildEffectiveMap(
    tenantId: string,
    eventoId: string,
    knownSeatIds: string[],
  ): Promise<Record<string, SeatStatusRecord>> {
    const doc = await this.mongo.getStatusDoc(tenantId, eventoId);
    const map: Record<string, SeatStatusRecord> = {};

    for (const seatId of knownSeatIds) {
      const persisted = doc?.asientos[seatId];
      if (persisted?.status === 'vendido' || persisted?.status === 'bloqueado') {
        map[seatId] = persisted;
        continue;
      }

      const hold = await this.redis.getHold(tenantId, eventoId, seatId);
      if (hold) {
        map[seatId] = {
          status: 'hold',
          expires_at: hold.expires_at,
          session_id: hold.session_id,
          updated_at: hold.created_at,
        };
        continue;
      }

      map[seatId] = persisted ?? { status: 'disponible' };
    }

    return map;
  }

  holdToRecord(expiresAt: string, sessionId: string, createdAt: string): SeatStatusRecord {
    return {
      status: 'hold',
      expires_at: expiresAt,
      session_id: sessionId,
      updated_at: createdAt,
    };
  }
}
