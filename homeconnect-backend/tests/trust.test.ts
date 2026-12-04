import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { createRefund } from '../src/services/paystack.service';
import { AppError } from '../src/utils/AppError';
import { signAccessToken } from '../src/utils/jwt';
import { publicName } from '../src/utils/names';
import { qualifiesAsTopRated, TOP_RATED_MIN_AVERAGE, TOP_RATED_MIN_REVIEWS } from '../src/utils/ratings';
import { initiateRefundSchema, openDisputeSchema, resolveDisputeSchema } from '../src/validators/dispute.validators';
import { moderateReviewSchema, submitReviewSchema } from '../src/validators/review.validators';

const id = '11111111-1111-1111-1111-111111111111';
const as = (role: 'customer' | 'business' | 'admin') => `Bearer ${signAccessToken(id, role)}`;

describe('Top Rated badge rule', () => {
  it('needs enough reviews AND a high enough average', () => {
    expect(TOP_RATED_MIN_REVIEWS).toBe(5);
    expect(TOP_RATED_MIN_AVERAGE).toBe(4.5);
    expect(qualifiesAsTopRated(4.5, 5)).toBe(true);
    expect(qualifiesAsTopRated(5, 5)).toBe(true);
  });
  it('is not given for a high average on too few reviews, or enough reviews on a low average', () => {
    expect(qualifiesAsTopRated(5, 4)).toBe(false);
    expect(qualifiesAsTopRated(4.49, 50)).toBe(false);
  });
  it('is never given to a business with no reviews', () => {
    expect(qualifiesAsTopRated(null, 0)).toBe(false);
  });
});

describe('public reviewer names', () => {
  it('shows only a first name and a last initial', () => {
    expect(publicName('Ada Obi Nwosu')).toBe('Ada N.');
    expect(publicName('Ada Obi')).toBe('Ada O.');
    expect(publicName('Ada')).toBe('Ada');
    expect(publicName('   ')).toBe('Customer');
  });
});

describe('validation', () => {
  it('review: rating 1 to 5 whole numbers, optional comment up to 2,000 characters', () => {
    expect(submitReviewSchema.safeParse({ rating: 5, comment: '' }).success).toBe(true);
    expect(submitReviewSchema.safeParse({ rating: 0, comment: '' }).success).toBe(false);
    expect(submitReviewSchema.safeParse({ rating: 6, comment: '' }).success).toBe(false);
    expect(submitReviewSchema.safeParse({ rating: 4.5, comment: '' }).success).toBe(false);
    expect(submitReviewSchema.safeParse({ rating: 5, comment: 'a'.repeat(2001) }).success).toBe(false);
  });

  it('moderation needs a reason', () => {
    expect(moderateReviewSchema.safeParse({ reason: 'abuse' }).success).toBe(true);
    expect(moderateReviewSchema.safeParse({ reason: 'no' }).success).toBe(false);
  });

  it('dispute: a real category and a description of at least 20 characters', () => {
    const good = { bookingId: id, category: 'no_show', description: 'The professional never arrived on the agreed day.' };
    expect(openDisputeSchema.safeParse(good).success).toBe(true);
    expect(openDisputeSchema.safeParse({ ...good, category: 'bad_vibes' }).success).toBe(false);
    expect(openDisputeSchema.safeParse({ ...good, description: 'too short' }).success).toBe(false);
  });

  it('a dispute decision needs an outcome and an explanation', () => {
    expect(resolveDisputeSchema.safeParse({ outcome: 'shared', resolution: 'Both sides agreed to split the cost.' }).success).toBe(true);
    expect(resolveDisputeSchema.safeParse({ outcome: 'shared', resolution: 'short' }).success).toBe(false);
    expect(resolveDisputeSchema.safeParse({ outcome: 'winner', resolution: 'Both sides agreed.' }).success).toBe(false);
  });

  it('a refund is a positive whole number of kobo with a reason', () => {
    expect(initiateRefundSchema.safeParse({ amountKobo: 500_000, reason: 'Work not done' }).success).toBe(true);
    expect(initiateRefundSchema.safeParse({ amountKobo: 0, reason: 'Work not done' }).success).toBe(false);
    expect(initiateRefundSchema.safeParse({ amountKobo: 10.5, reason: 'Work not done' }).success).toBe(false);
    expect(initiateRefundSchema.safeParse({ amountKobo: 1000, reason: 'x' }).success).toBe(false);
  });
});

describe('Paystack refund call', () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  afterEach(() => fetchMock.mockReset());
  const reply = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce({ ok: status < 400, status, json: async () => body });
  const input = { reference: 'HC-abc', amountKobo: 500_000, customerNote: 'Work not done', merchantNote: 'refund 1' };

  it('asks Paystack to refund a transaction by reference, in kobo', async () => {
    reply(200, { status: true, data: { id: 4242, status: 'pending' } });
    const result = await createRefund(input);

    const [url, options] = fetchMock.mock.calls[0] as [string, { body: string; headers: Record<string, string> }];
    expect(url).toMatch(/\/refund$/);
    expect(options.headers.Authorization).toMatch(/^Bearer sk_test_/);
    expect(JSON.parse(options.body)).toMatchObject({ transaction: 'HC-abc', amount: 500_000, currency: 'NGN' });
    expect(result).toEqual({ providerId: '4242', status: 'pending' });
  });

  it('understands processed and failed', async () => {
    reply(200, { status: true, data: { id: 'abc', status: 'processed' } });
    expect((await createRefund(input)).status).toBe('processed');
    reply(200, { status: true, data: { id: 'abc', status: 'failed' } });
    expect((await createRefund(input)).status).toBe('failed');
  });

  it('gives a clear error when Paystack refuses', async () => {
    reply(400, { status: false, message: 'Transaction has already been fully reversed' });
    const error = (await createRefund(input).catch((e: unknown) => e)) as AppError;
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(400);
    expect(error.message).toMatch(/could not start that refund/i);
  });
});

describe('reviews: access control and validation', () => {
  it('lets only customers review, and only with a valid rating', async () => {
    const post = (role: 'customer' | 'business', body: unknown) =>
      request(app).post(`/api/v1/customer/bookings/${id}/review`).set('Authorization', as(role)).send(body as object);
    expect((await post('business', { rating: 5, comment: '' })).status).toBe(403);
    expect((await post('customer', { rating: 9, comment: '' })).status).toBe(400);
    expect((await post('customer', {})).status).toBe(400);
  });

  it('lets only businesses reply and report, with real content', async () => {
    const reply = (role: 'customer' | 'business', body: unknown) =>
      request(app).post(`/api/v1/business/reviews/${id}/response`).set('Authorization', as(role)).send(body as object);
    expect((await reply('customer', { body: 'Thanks' })).status).toBe(403);
    expect((await reply('business', { body: '' })).status).toBe(400);

    const report = await request(app).post(`/api/v1/business/reviews/${id}/report`).set('Authorization', as('business')).send({ reason: 'x' });
    expect(report.status).toBe(400);
  });

  it('rejects a malformed business id on the public reviews page', async () => {
    expect((await request(app).get('/api/v1/businesses/not-a-uuid/reviews')).status).toBe(400);
  });
});

describe('disputes: access control and validation', () => {
  it('requires login, and keeps admins out of the party routes', async () => {
    expect((await request(app).get('/api/v1/disputes')).status).toBe(401);
    expect((await request(app).get('/api/v1/disputes').set('Authorization', as('admin'))).status).toBe(403);
  });

  it('rejects bad input before touching the database', async () => {
    const open = (body: unknown) => request(app).post('/api/v1/disputes').set('Authorization', as('customer')).send(body as object);
    expect((await open({})).status).toBe(400);
    expect((await open({ bookingId: id, category: 'no_show', description: 'short' })).status).toBe(400);

    const message = await request(app).post('/api/v1/disputes/not-a-uuid/messages').set('Authorization', as('customer')).send({ body: 'hello' });
    expect(message.status).toBe(400);

    const noFile = await request(app).post(`/api/v1/disputes/${id}/evidence`).set('Authorization', as('customer'));
    expect(noFile.status).toBe(400);
  });
});

describe('admin trust endpoints: access control', () => {
  it('keeps customers and businesses out', async () => {
    for (const path of ['/api/v1/admin/disputes', '/api/v1/admin/reviews', '/api/v1/admin/activity']) {
      expect((await request(app).get(path).set('Authorization', as('customer'))).status).toBe(403);
      expect((await request(app).get(path).set('Authorization', as('business'))).status).toBe(403);
      expect((await request(app).get(path)).status).toBe(401);
    }
  });

  it('requires a decision, a reason and a valid refund', async () => {
    const admin = (path: string, body: unknown) => request(app).post(path).set('Authorization', as('admin')).send(body as object);
    expect((await admin(`/api/v1/admin/disputes/${id}/resolve`, {})).status).toBe(400);
    expect((await admin(`/api/v1/admin/reviews/${id}/hide`, { reason: 'x' })).status).toBe(400);
    expect((await admin(`/api/v1/admin/payments/${id}/refunds/initiate`, { amountKobo: -1, reason: 'Work not done' })).status).toBe(400);
    expect((await admin(`/api/v1/admin/review-reports/${id}/resolve`, { decision: 'maybe' })).status).toBe(400);
  });
});