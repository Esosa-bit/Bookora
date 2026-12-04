import http from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeSockets, emitToUser, initSockets } from '../src/sockets/io';
import { signAccessToken } from '../src/utils/jwt';

const SECRET = 'test-secret-test-secret-test-secret-123456'; // set in vitest.config.ts
const alice = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const bob = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const suspended = new Set<string>();

let server: http.Server;
let url = '';
const open: Socket[] = [];

function client(token?: string): Socket {
  const socket = connect(url, { auth: token ? { token } : {}, transports: ['websocket'], reconnection: false, forceNew: true });
  open.push(socket);
  return socket;
}

const connected = (socket: Socket) =>
  new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', (error) => reject(error));
  });

const next = <T>(socket: Socket, event: string) => new Promise<T>((resolve) => socket.once(event, resolve));
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A token that lives for `seconds` (negative = already expired). */
const tokenFor = (userId: string, seconds: number) =>
  jwt.sign({ role: 'customer' }, SECRET, { subject: userId, issuer: 'homeconnect', algorithm: 'HS256', expiresIn: seconds });

beforeAll(async () => {
  server = http.createServer();
  initSockets(server, { isUserActive: async (id) => !suspended.has(id) });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  open.forEach((socket) => socket.disconnect());
  await closeSockets();
  server.close();
});

describe('socket authentication', () => {
  it('refuses a connection with no token', async () => {
    await expect(connected(client())).rejects.toThrow('unauthorized');
  });

  it('refuses a garbage token and an expired token', async () => {
    await expect(connected(client('not.a.token'))).rejects.toThrow('unauthorized');
    await expect(connected(client(tokenFor(alice, -30)))).rejects.toThrow('unauthorized');
  });

  it('refuses a suspended account', async () => {
    suspended.add(bob);
    await expect(connected(client(signAccessToken(bob, 'customer')))).rejects.toThrow('unauthorized');
    suspended.delete(bob);
  });

  it('accepts a valid token', async () => {
    await expect(connected(client(signAccessToken(alice, 'customer')))).resolves.toBeUndefined();
  });

  it('disconnects the socket when its token expires', async () => {
    const socket = client(tokenFor(alice, 1)); // lives for one second
    await connected(socket);
    const reason = await new Promise<string>((resolve) => socket.once('disconnect', resolve));
    expect(reason).toBe('io server disconnect');
  }, 10_000);
});

describe('room isolation', () => {
  it('delivers an event only to the user it is for', async () => {
    const forAlice = client(signAccessToken(alice, 'customer'));
    const forBob = client(signAccessToken(bob, 'business'));
    await Promise.all([connected(forAlice), connected(forBob)]);

    let bobHeard = false;
    forBob.on('message:new', () => {
      bobHeard = true;
    });

    const alicePromise = next<{ body: string }>(forAlice, 'message:new');
    emitToUser(alice, 'message:new', { body: 'private to alice' });

    expect((await alicePromise).body).toBe('private to alice');
    await pause(150);
    expect(bobHeard).toBe(false);
  });

  it('does not let a client join someone else\'s room by asking', async () => {
    const mallory = client(signAccessToken(bob, 'business'));
    await connected(mallory);

    let heard = false;
    mallory.on('notification:new', () => {
      heard = true;
    });
    // None of these does anything: the server registers no such events.
    mallory.emit('join', `user:${alice}`);
    mallory.emit('join-room', `user:${alice}`);
    mallory.emit('subscribe', alice);
    await pause(100);

    emitToUser(alice, 'notification:new', { title: 'for alice only' });
    await pause(150);
    expect(heard).toBe(false);
  });

  it('delivers to every open tab of the same user', async () => {
    const tabA = client(signAccessToken(alice, 'customer'));
    const tabB = client(signAccessToken(alice, 'customer'));
    await Promise.all([connected(tabA), connected(tabB)]);

    const both = Promise.all([next(tabA, 'ping'), next(tabB, 'ping')]);
    emitToUser(alice, 'ping', { ok: true });
    await expect(both).resolves.toHaveLength(2);
  });
});