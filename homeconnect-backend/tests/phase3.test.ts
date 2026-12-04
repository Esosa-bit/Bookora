import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { detectFileType } from '../src/utils/fileValidation';
import { signAccessToken } from '../src/utils/jwt';
import { reviewSchema } from '../src/validators/verification.validators';

const id = '11111111-1111-1111-1111-111111111111';
const bearer = (role: 'customer' | 'business' | 'admin') => `Bearer ${signAccessToken(id, role)}`;
const pad = (bytes: number[]) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(16)]);

describe('file type detection (real bytes, not the filename)', () => {
  it('accepts jpeg, png and pdf', () => {
    expect(detectFileType(pad([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg');
    expect(detectFileType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.mime).toBe('image/png');
    expect(detectFileType(pad([0x25, 0x50, 0x44, 0x46]))?.mime).toBe('application/pdf');
  });

  it('rejects an executable pretending to be an image', () => {
    expect(detectFileType(pad([0x4d, 0x5a, 0x90, 0x00]))).toBeNull(); // "MZ" = Windows .exe
  });
});

describe('verification review rules', () => {
  it('approval needs at least one badge', () => {
    expect(reviewSchema.safeParse({ decision: 'approve', badges: [] }).success).toBe(false);
    expect(reviewSchema.safeParse({ decision: 'approve', badges: ['identity_verified'] }).success).toBe(true);
  });

  it('rejection needs a reason', () => {
    expect(reviewSchema.safeParse({ decision: 'reject' }).success).toBe(false);
    expect(reviewSchema.safeParse({ decision: 'reject', notes: 'ID is blurry' }).success).toBe(true);
  });

  it('top_rated can never be awarded by hand', () => {
    expect(reviewSchema.safeParse({ decision: 'approve', badges: ['top_rated'] }).success).toBe(false);
  });
});

describe('role-based access to Phase 3 endpoints', () => {
  it('requires login for customer, business and admin routes', async () => {
    expect((await request(app).get('/api/v1/customer/addresses')).status).toBe(401);
    expect((await request(app).get('/api/v1/business/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/verification-requests')).status).toBe(401);
  });

  it('blocks the wrong role', async () => {
    const get = (path: string, role: 'customer' | 'business') =>
      request(app).get(path).set('Authorization', bearer(role));

    expect((await get('/api/v1/customer/addresses', 'business')).status).toBe(403);
    expect((await get('/api/v1/business/me', 'customer')).status).toBe(403);
    expect((await get('/api/v1/admin/verification-requests', 'customer')).status).toBe(403);
    expect((await get('/api/v1/admin/verification-requests', 'business')).status).toBe(403);
  });

  it('rejects a non-UUID business id on the public route', async () => {
    const res = await request(app).get('/api/v1/businesses/not-a-uuid');
    expect(res.status).toBe(400);
  });
});