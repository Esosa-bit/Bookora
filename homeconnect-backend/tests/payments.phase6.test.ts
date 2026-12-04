import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { signJwtForTest } from './helpers';
import { signPaystackBody } from '../src/utils/paystackSignature';

const SECRET = 'sk_test_dummy_key_for_tests';
const id = '11111111-1111-1111-1111-111111111111';
const hook = (raw: string, signature?: string) => {
  const req = request(app).post('/api/v1/webhooks/paystack').set('Content-Type', 'application/json');
  if (signature !== undefined) req.set('x-paystack-signature', signature);
  return req.send(raw);
};

describe('Paystack webhook endpoint', () => {
  const raw = JSON.stringify({ event: 'charge.success', data: { reference: 'HC-1' } });

  it('rejects a missing or wrong signature (401)', async () => {
    expect((await hook(raw)).status).toBe(401);
    expect((await hook(raw, 'deadbeef')).status).toBe(401);
  });

  it('rejects a body that was changed after signing', async () => {
    const signatureForOtherBody = signPaystackBody(Buffer.from('{"event":"charge.success","data":{"reference":"HC-2"}}'), SECRET);
    expect((await hook(raw, signatureForOtherBody)).status).toBe(401);
  });

  it('accepts a correctly signed request but rejects junk payloads before any database work', async () => {
    const junk = '{"foo":1}';
    const res = await hook(junk, signPaystackBody(Buffer.from(junk), SECRET));
    expect(res.status).toBe(400); // signature passed; payload shape failed
    const notJson = 'not json';
    expect((await hook(notJson, signPaystackBody(Buffer.from(notJson), SECRET))).status).toBe(400);
  });
});

describe('payment endpoints: access control and validation', () => {
  const as = (role: 'customer' | 'business' | 'admin') => `Bearer ${signJwtForTest(id, role)}`;

  it('requires login', async () => {
    expect((await request(app).post(`/api/v1/customer/bookings/${id}/payments`).send({ kind: 'full' })).status).toBe(401);
    expect((await request(app).get('/api/v1/business/earnings')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/payments')).status).toBe(401);
  });

  it('keeps each role on its own side', async () => {
    const pay = await request(app).post(`/api/v1/customer/bookings/${id}/payments`).set('Authorization', as('business')).send({ kind: 'full' });
    expect(pay.status).toBe(403);
    expect((await request(app).get('/api/v1/business/earnings').set('Authorization', as('customer'))).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/payments').set('Authorization', as('business'))).status).toBe(403);
    expect((await request(app).put('/api/v1/admin/commission').set('Authorization', as('customer')).send({ rateBps: 1000 })).status).toBe(403);
  });

  it('rejects a bad payment request before touching the database', async () => {
    const bad = (body: unknown) =>
      request(app).post(`/api/v1/customer/bookings/${id}/payments`).set('Authorization', as('customer')).send(body as object);
    expect((await bad({ kind: 'free' })).status).toBe(400);
    expect((await bad({ kind: 'deposit', amountKobo: -5 })).status).toBe(400);
    expect((await bad({ kind: 'deposit', amountKobo: 1.5 })).status).toBe(400);
  });

  it('validates the commission and payout inputs', async () => {
    const commission = (body: unknown) =>
      request(app).put('/api/v1/admin/commission').set('Authorization', as('admin')).send(body as object);
    expect((await commission({ rateBps: 9000 })).status).toBe(400); // above 50%
    expect((await commission({ rateBps: -1 })).status).toBe(400);

    const payout = await request(app)
      .put('/api/v1/business/payout')
      .set('Authorization', as('business'))
      .send({ bankCode: '058', accountNumber: '123', password: 'x' });
    expect(payout.status).toBe(400); // account number must be 10 digits
  });
});