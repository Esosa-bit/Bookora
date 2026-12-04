import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { signAccessToken } from '../src/utils/jwt';
import { availabilitySchema } from '../src/validators/availability.validators';

const id = '11111111-1111-1111-1111-111111111111';
const bearer = (role: 'customer' | 'business' | 'admin') => `Bearer ${signAccessToken(id, role)}`;
const search = (qs: string) => request(app).get(`/api/v1/search/businesses?${qs}`);

describe('search query validation', () => {
  it('rejects a minimum budget above the maximum', async () => {
    const res = await search('budgetMin=3000000&budgetMax=1000000');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
  it('rejects an LGA without a state', async () => {
    expect((await search('lgaId=5')).status).toBe(400);
  });
  it('rejects an unknown sort and a past date', async () => {
    expect((await search('sort=cheapest_first')).status).toBe(400);
    expect((await search('preferredDate=2020-01-01')).status).toBe(400);
  });
  it('rejects a page size above the limit', async () => {
    expect((await search('pageSize=500')).status).toBe(400);
  });
});

describe('Phase 4 access control', () => {
  it('requires login for the business management routes', async () => {
    expect((await request(app).get('/api/v1/business/me/services')).status).toBe(401);
    expect((await request(app).get('/api/v1/business/me/availability')).status).toBe(401);
  });
  it('blocks customers from managing services', async () => {
    const res = await request(app).get('/api/v1/business/me/services').set('Authorization', bearer('customer'));
    expect(res.status).toBe(403);
  });
  it('rejects an invalid service payload before touching the database', async () => {
    const res = await request(app)
      .post('/api/v1/business/me/services')
      .set('Authorization', bearer('business'))
      .send({ serviceId: 1, pricingType: 'free', materialsIncluded: false });
    expect(res.status).toBe(400);
  });
});

describe('availability schema', () => {
  const week = (open: boolean) =>
    [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      isOpen: open,
      openTime: open ? '08:00' : null,
      closeTime: open ? '17:00' : null,
    }));

  it('accepts a valid week', () => {
    expect(availabilitySchema.safeParse({ acceptsEmergency: false, hours: week(true) }).success).toBe(true);
  });
  it('rejects closing before opening', () => {
    const hours = week(true);
    hours[1] = { weekday: 1, isOpen: true, openTime: '17:00', closeTime: '08:00' };
    expect(availabilitySchema.safeParse({ acceptsEmergency: false, hours }).success).toBe(false);
  });
  it('requires all seven days', () => {
    expect(availabilitySchema.safeParse({ acceptsEmergency: false, hours: week(false).slice(0, 6) }).success).toBe(false);
  });
});