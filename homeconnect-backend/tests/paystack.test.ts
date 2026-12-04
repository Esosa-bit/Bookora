import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../src/utils/AppError';
import { signPaystackBody, verifyPaystackSignature } from '../src/utils/paystackSignature';
import { initializeTransaction, resolveAccount, verifyTransaction } from '../src/services/paystack.service';

const SECRET = 'sk_test_dummy_key_for_tests'; // set in vitest.config.ts

describe('webhook signature (HMAC-SHA512 of the raw body)', () => {
  const body = Buffer.from(JSON.stringify({ event: 'charge.success', data: { reference: 'HC-1' } }));

  it('accepts the correct signature', () => {
    expect(verifyPaystackSignature(body, signPaystackBody(body, SECRET))).toBe(true);
  });
  it('rejects a tampered body, a wrong key, and a missing or short signature', () => {
    const good = signPaystackBody(body, SECRET);
    expect(verifyPaystackSignature(Buffer.from('{"event":"charge.success","data":{"reference":"HC-2"}}'), good)).toBe(false);
    expect(verifyPaystackSignature(body, signPaystackBody(body, 'sk_test_other'))).toBe(false);
    expect(verifyPaystackSignature(body, undefined)).toBe(false);
    expect(verifyPaystackSignature(body, 'abc')).toBe(false);
  });
});

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
const reply = (status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce({ ok: status < 400, status, json: async () => body });

afterEach(() => fetchMock.mockReset());

describe('Paystack client', () => {
  const init = {
    email: 'ada@example.com',
    amountKobo: 2_000_000,
    reference: 'HC-abc',
    callbackUrl: 'http://localhost:5174/payment/callback',
    subaccountCode: 'ACCT_123',
    commissionKobo: 200_000,
    metadata: { bookingId: 'b1' },
  };
  const initOk = { status: true, data: { authorization_url: 'https://checkout.paystack.com/xyz', access_code: 'ac', reference: 'HC-abc' } };

  it('starts a split payment in kobo with the secret key in the header only', async () => {
    reply(200, initOk);
    const result = await initializeTransaction(init);

    expect(result.authorizationUrl).toBe('https://checkout.paystack.com/xyz');
    const [url, options] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string>; body: string }];
    expect(url).toMatch(/\/transaction\/initialize$/);
    expect(options.headers.Authorization).toBe(`Bearer ${SECRET}`);

    const body = JSON.parse(options.body);
    expect(body).toMatchObject({ amount: 2_000_000, currency: 'NGN', subaccount: 'ACCT_123', transaction_charge: 200_000 });
    expect(options.body).not.toContain(SECRET); // the key is never in the payload
  });

  it('leaves out transaction_charge when the commission is zero', async () => {
    reply(200, initOk);
    await initializeTransaction({ ...init, commissionKobo: 0 });
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body);
    expect(body).not.toHaveProperty('transaction_charge');
  });

  it('reads a verified transaction', async () => {
    reply(200, {
      status: true,
      data: { id: 99, status: 'success', reference: 'HC-abc', amount: 2_000_000, currency: 'NGN', channel: 'card', paid_at: '2030-01-01T10:00:00Z', gateway_response: 'Successful' },
    });
    expect(await verifyTransaction('HC-abc')).toMatchObject({ id: 99, status: 'success', amount: 2_000_000, channel: 'card' });
  });

  it('turns a provider failure into a safe error that never contains the key', async () => {
    reply(500, { status: false, message: 'Internal error' });
    const error = await verifyTransaction('HC-abc').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).statusCode).toBe(502);
    expect(String((error as AppError).message)).not.toContain(SECRET);
  });

  it('rejects an unexpected response shape instead of trusting it', async () => {
    reply(200, { status: true, data: { status: 'success' } }); // missing amount, reference...
    await expect(verifyTransaction('HC-abc')).rejects.toBeInstanceOf(AppError);
  });

  it('gives a friendly message when an account cannot be resolved', async () => {
    reply(422, { status: false, message: 'Could not resolve account name' });
    const error = (await resolveAccount('058', '0000000000').catch((e: unknown) => e)) as AppError;
    expect(error.statusCode).toBe(400);
    expect(error.message).toMatch(/could not verify that account/i);
  });
});