import http from 'node:http';
import { app } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { pool } from './database/pool';
import { findUserById } from './database/repositories/user.repository';
import { startReminderScheduler } from './services/reminder.service';
import { initSockets } from './sockets/io';

// An explicit http.Server is used so Socket.IO can attach to it in Phase 7.
const server = http.createServer(app);
initSockets(server, {
  isUserActive: async (userId) => (await findUserById(userId))?.status === 'active',
});
if (env.remindersEnabled) startReminderScheduler();

server.listen(env.PORT, () => {
  logger.info(`Bookora API listening on port ${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received, shutting down gracefully`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));