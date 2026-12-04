import type { Response } from 'express';

interface SuccessOptions {
  status?: number;
  meta?: Record<string, unknown>;
}

export function sendSuccess<T>(res: Response, data: T, options: SuccessOptions = {}): Response {
  const { status = 200, meta } = options;
  return res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
}

export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown,
): Response {
  return res.status(status).json({
    success: false,
    error: { code, message, ...(details !== undefined ? { details } : {}) },
  });
}