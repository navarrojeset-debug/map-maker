import cors from 'cors';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { env } from './config/env';
import { PublicApiController } from './controllers/public-api.controller';
import { InternalApiController } from './controllers/internal-api.controller';
import { internalAuthMiddleware } from './middleware/internal-auth.middleware';
import { AuthTokenService } from './services/auth-token.service';
import { MongoStatusService } from './services/mongo-status.service';
import { RedisHoldService } from './services/redis-hold.service';
import { SeatStatusMergeService } from './services/seat-status-merge.service';
import { WaitroomService } from './services/waitroom.service';
import { registerSeatSocketHandlers } from './sockets/seat-events.handler';

export interface AppContext {
  httpServer: ReturnType<typeof createServer>;
  io: Server;
  mongo: MongoStatusService;
  redis: RedisHoldService;
  waitroom: WaitroomService;
}

export async function createApp(): Promise<AppContext> {
  const app = express();
  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  const mongo = new MongoStatusService();
  await mongo.connect();

  const redis = new RedisHoldService();
  const merge = new SeatStatusMergeService(mongo, redis);
  const auth = new AuthTokenService();
  const waitroom = new WaitroomService(auth);

  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: env.corsOrigin, methods: ['GET', 'POST'] },
    path: '/realtime',
  });

  const publicApi = new PublicApiController(mongo, merge);
  const internalApi = new InternalApiController(io, mongo, redis);

  app.get('/health', publicApi.health);
  app.get('/api/v1/tenants/:tenantId/events/:eventoId/seat-map', publicApi.getSeatMap);

  const internal = express.Router();
  internal.use(internalAuthMiddleware);
  internal.post('/events/:eventoId/seats/sold', internalApi.markSold);
  internal.post('/events/:eventoId/seats/bulk-sold', internalApi.bulkMarkSold);
  internal.delete('/events/:eventoId/holds/:asientoId', internalApi.releaseHold);
  app.use('/internal/v1', internal);

  registerSeatSocketHandlers(io, { auth, mongo, redis, merge, waitroom });
  waitroom.startAdmissionLoop(io);

  return { httpServer, io, mongo, redis, waitroom };
}
