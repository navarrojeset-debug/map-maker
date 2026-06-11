import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { fail } from '../utils/api-response';

/**
 * Protege endpoints /internal/* — solo Laravel (o servicios de confianza).
 */
export function internalAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
  const key = req.header('X-Internal-Api-Key');
  if (!key || key !== env.internalApiKey) {
    fail(res, 401, 'UNAUTHORIZED', 'API key interna inválida');
    return;
  }
  next();
}
