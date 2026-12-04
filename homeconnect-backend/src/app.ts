import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { apiRouter } from './routes';
import { apiLimiter } from './middleware/rateLimiters';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { AppError } from './utils/AppError';
import { paystackWebhook } from './controllers/webhook.controller';
import { webhookLimiter } from './middleware/rateLimiters';

export const app = express();

// Render sits behind a proxy; needed for correct client IPs (rate limiting) and Secure cookies.
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet());
app.use(pinoHttp({ logger }));

app.use(
  cors({
    origin(origin, callback) {
      // No Origin header = non-browser caller (curl, Paystack webhooks, health checks).
      if (!origin || env.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(403, 'CORS_ORIGIN_DENIED', 'Origin not allowed'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  }),
);

// NOTE (Phase 6): the Paystack webhook route must be mounted BEFORE express.json()
// so its raw body is available for signature verification.
// The signature is calculated over the exact raw bytes, so this route must see the body unparsed.
app.post('/api/v1/webhooks/paystack', webhookLimiter, express.raw({ type: '*/*', limit: '1mb' }), paystackWebhook);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use('/api/v1', apiLimiter, apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);