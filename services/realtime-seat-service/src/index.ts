import { env } from './config/env';
import { createApp } from './app';

async function main(): Promise<void> {
  const { httpServer, mongo, redis, waitroom } = await createApp();

  httpServer.listen(env.port, () => {
    console.log(`[realtime-seat-service] listening on :${env.port}`);
    console.log(`[realtime-seat-service] socket path: /realtime`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[realtime-seat-service] ${signal} — shutting down`);
    waitroom.stop();
    await redis.disconnect();
    await mongo.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[realtime-seat-service] fatal', err);
  process.exit(1);
});
