import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';

const customerBody = {
  role: 'customer',
  fullName: 'Ada Obi',
  email: 'ada@example.com',
  phone: '08031234567',
  password: 'Passw0rdX',
  stateId: 1,
  lgaId: 1,
  neighbourhood: 'Ikeja GRA',
};

const post = (body: unknown) => request(app).post('/api/v1/auth/register').send(body as object);

describe('auth request validation and guards', () => {
  it('rejects a weak password', async () => {
    const res = await post({ ...customerBody, password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('does not allow registering as admin', async () => {
    expect((await post({ ...customerBody, role: 'admin' })).status).toBe(400);
  });

  it('rejects an invalid Nigerian phone number', async () => {
    expect((await post({ ...customerBody, phone: '12345' })).status).toBe(400);
  });

  it('requires a state and LGA', async () => {
    const { stateId: _s, lgaId: _l, ...withoutLocation } = customerBody;
    expect((await post(withoutLocation)).status).toBe(400);
  });

  it('requires business details when registering a business', async () => {
    const res = await post({ ...customerBody, role: 'business' });
    expect(res.status).toBe(400);
  });

  it('requires a token for /auth/me', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
  });

  it('rejects refresh with a cookie but no CSRF header', async () => {
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', 'hc_refresh=abc');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('rejects refresh with no session cookie', async () => {
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(401);
  });
});