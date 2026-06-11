import Redis from 'ioredis';
import { env } from '../config/env';
import type { RedisHoldPayload } from '../types/seat-status.types';
import { holdRedisKey, sessionHoldsKey } from '../utils/room-keys';

/**
 * Gestiona holds atómicos con SETNX + TTL (doc 01 §3).
 * Una llave por asiento: hold:{tenant_id}:{evento_id}:asiento:{asiento_id}
 */
export class RedisHoldService {
  private readonly redis: Redis;

  constructor(redis?: Redis) {
    this.redis = redis ?? new Redis(env.redisUrl, { maxRetriesPerRequest: 3 });
  }

  async tryAcquireHold(payload: RedisHoldPayload): Promise<boolean> {
    const key = holdRedisKey(payload.tenant_id, payload.evento_id, payload.asiento_id);
    const serialized = JSON.stringify(payload);

    const acquired = await this.redis.set(key, serialized, 'EX', env.holdTtlSeconds, 'NX');
    if (acquired !== 'OK') {
      return false;
    }

    await this.redis.sadd(sessionHoldsKey(payload.session_id), key);
    await this.redis.expire(sessionHoldsKey(payload.session_id), env.holdTtlSeconds);
    return true;
  }

  async getHold(
    tenantId: string,
    eventoId: string,
    asientoId: string,
  ): Promise<RedisHoldPayload | null> {
    const raw = await this.redis.get(holdRedisKey(tenantId, eventoId, asientoId));
    return raw ? (JSON.parse(raw) as RedisHoldPayload) : null;
  }

  /** Libera hold solo si pertenece a la sesión solicitante (seguridad). */
  async releaseHold(
    tenantId: string,
    eventoId: string,
    asientoId: string,
    sessionId: string,
  ): Promise<boolean> {
    const key = holdRedisKey(tenantId, eventoId, asientoId);
    const existing = await this.getHold(tenantId, eventoId, asientoId);
    if (!existing || existing.session_id !== sessionId) {
      return false;
    }
    await this.redis.del(key);
    await this.redis.srem(sessionHoldsKey(sessionId), key);
    return true;
  }

  /** Llamado por Laravel tras pago exitoso — sin validar sesión. */
  async forceReleaseHold(tenantId: string, eventoId: string, asientoId: string): Promise<void> {
    const key = holdRedisKey(tenantId, eventoId, asientoId);
    const existing = await this.getHold(tenantId, eventoId, asientoId);
    if (existing) {
      await this.redis.srem(sessionHoldsKey(existing.session_id), key);
    }
    await this.redis.del(key);
  }

  async listSessionHolds(sessionId: string): Promise<string[]> {
    const keys = await this.redis.smembers(sessionHoldsKey(sessionId));
    const asientoIds: string[] = [];
    for (const key of keys) {
      const raw = await this.redis.get(key);
      if (raw) {
        const parsed = JSON.parse(raw) as RedisHoldPayload;
        asientoIds.push(parsed.asiento_id);
      }
    }
    return asientoIds;
  }

  /** Suscribe a expiraciones de TTL para emitir seat:status_changed (disponible). */
  enableExpiryNotifications(onExpire: (key: string) => void): void {
    const sub = new Redis(env.redisUrl);
    sub.subscribe('__keyevent@0__:expired', (err) => {
      if (err) console.error('[Redis] keyevent subscribe error', err);
    });
    sub.on('message', (_channel, expiredKey) => {
      if (expiredKey.startsWith('hold:')) {
        onExpire(expiredKey);
      }
    });
  }

  async disconnect(): Promise<void> {
    await this.redis.quit();
  }
}
