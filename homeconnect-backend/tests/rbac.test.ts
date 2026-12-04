import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticate, authorize } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { signAccessToken } from '../src/utils/jwt';

const app = express();
app.get('/admin-only', authenticate, authorize('admin'), (_req, res) => {
  res.json({ ok: true });
});
app.use(errorHandler);

const id = '11111111-1111-1111-1111-111111111111';

describe('role-based access control', () => {
  it('rejects requests without a token (401)', async () => {
    const res = await request(app).get('/admin-only');
    expect(res.status).toBe(401);
  });

  it('rejects a tampered token (401)', async () => {
    const res = await request(app).get('/admin-only').set('Authorization', 'Bearer not.a.token');
    expect(res.status).toBe(401);
  });

  it('rejects a customer on an admin route (403)', async () => {
    const token = signAccessToken(id, 'customer');
    const res = await request(app).get('/admin-only').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('allows an admin (200)', async () => {
    const token = signAccessToken(id, 'admin');
    const res = await request(app).get('/admin-only').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});