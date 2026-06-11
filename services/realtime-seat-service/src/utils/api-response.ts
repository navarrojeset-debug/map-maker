import type { Response } from 'express';

export interface ApiErrorBody {
  error: string;
  code: string;
  details?: unknown;
}

export function ok<T>(res: Response, data: T, status = 200): Response {
  return res.status(status).json({ success: true, data });
}

export function fail(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown,
): Response {
  const body: ApiErrorBody = { error: message, code, details };
  return res.status(status).json({ success: false, ...body });
}
