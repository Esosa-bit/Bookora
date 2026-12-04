import { Router } from 'express';
import { env } from '../config/env';
import { query } from '../database/pool';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';

export const healthRouter = Router();

// Liveness: does the server respond?
healthRouter.get('/', (_req, res) => {
  sendSuccess(res, {
    status: 'ok',
    service: 'bookora-api',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// Readiness: can the server reach the database?
healthRouter.get('/db', async (_req, res) => {
  try {
    const result = await query<{ now: Date }>('SELECT NOW() AS now');
    sendSuccess(res, { database: 'connected', serverTime: result.rows[0]?.now });
  } catch {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database is not reachable');
  }
});