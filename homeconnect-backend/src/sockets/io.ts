import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../config/logger';
import type { AuthUser } from '../types/auth';
import { verifyAccessToken } from '../utils/jwt';

export interface SocketDeps {
  /** Checked on every connection, so a suspended account cannot connect. */
  isUserActive: (userId: string) => Promise<boolean>;
}

let io: Server | null = null;

/** Every user has exactly one private room, and only the server ever puts them in it. */
export const userRoom = (userId: string): string => `user:${userId}`;

function expiryOf(token: string): number | null {
  const payload = jwt.decode(token);
  return payload && typeof payload === 'object' && typeof payload.exp === 'number' ? payload.exp * 1000 : null;
}

export function initSockets(server: HttpServer, deps: SocketDeps): Server {
  const instance = new Server(server, { cors: { origin: env.corsOrigins, credentials: true } });

  // 1. Authenticate before the connection is accepted. The same access token as the API is used.
  instance.use(async (socket, next) => {
    try {
      const token: unknown = socket.handshake.auth?.token;
      if (typeof token !== 'string' || token.length === 0) {
        next(new Error('unauthorized'));
        return;
      }
      const user = verifyAccessToken(token);
      if (!(await deps.isUserActive(user.id))) {
        next(new Error('unauthorized'));
        return;
      }
      socket.data.user = user;
      socket.data.expiresAt = expiryOf(token);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  instance.on('connection', (socket) => {
    const user = socket.data.user as AuthUser;

    // 2. The SERVER chooses the room. No client event can join any other room.
    void socket.join(userRoom(user.id));

    // 3. The connection ends when the token does. The browser refreshes its session and reconnects.
    const expiresAt = socket.data.expiresAt as number | null;
    let timer: NodeJS.Timeout | undefined;
    if (expiresAt !== null) {
      timer = setTimeout(() => socket.disconnect(true), Math.max(0, expiresAt - Date.now()));
      timer.unref();
    }
    socket.on('disconnect', () => {
      if (timer) clearTimeout(timer);
    });

    logger.debug({ userId: user.id }, 'Socket connected');
  });

  io = instance;
  return instance;
}

/** Sends an event to one user's private room. A no-op when sockets are not running. */
export function emitToUser(userId: string, event: string, payload: unknown): void {
  io?.to(userRoom(userId)).emit(event, payload);
}

export async function closeSockets(): Promise<void> {
  const instance = io;
  io = null;
  if (instance) await instance.close();
}