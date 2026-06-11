import 'dotenv/config';

function secret(name: string, devFallback: string): string {
  const value = process.env[name];
  if (value) return value;
  if ((process.env.NODE_ENV ?? 'development') === 'production') {
    throw new Error(`Variable de entorno requerida en producción: ${name}`);
  }
  return devFallback;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/emitickets',
  mongodbDb: process.env.MONGODB_DB ?? 'emitickets',
  jwtSecret: secret('JWT_SECRET', 'dev-jwt-secret'),
  internalApiKey: secret('INTERNAL_API_KEY', 'dev-internal-key'),
  holdTtlSeconds: Number(process.env.HOLD_TTL_SECONDS ?? 600),
  roomMaxConnections: Number(process.env.ROOM_MAX_CONNECTIONS ?? 1500),
  waitroomAdmitBatch: Number(process.env.WAITROOM_ADMIT_BATCH ?? 50),
  waitroomAdmitIntervalMs: Number(process.env.WAITROOM_ADMIT_INTERVAL_MS ?? 60_000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:4200',
} as const;
