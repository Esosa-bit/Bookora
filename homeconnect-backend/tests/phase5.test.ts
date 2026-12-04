import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { detectMedia } from '../src/utils/fileValidation';
import { signAccessToken } from '../src/utils/jwt';
import { quotationTotal } from '../src/utils/quotation';
import { bookingStatusSchema } from '../src/validators/booking.validators';
import { quotationSchema } from '../src/validators/quotation.validators';
import { createRequestSchema } from '../src/validators/request.validators';

const id = '550e8400-e29b-41d4-a716-446655440000';
const bearer = (role: 'customer' | 'business' | 'admin') => `Bearer ${signAccessToken(id, role)}`;
const FUTURE = '2999-01-01';

const goodQuotation = {
  labourKobo: 3_000_000,
  materialsKobo: 1_000_000,
  transportKobo: 500_000,
  otherKobo: 0,
  otherDescription: '',
  durationDays: 2,
  proposedStartDate: FUTURE,
  validUntil: FUTURE,
  notes: '',
  terms: '',
};

describe('quotation rules', () => {
  it('calculates the total from its parts', () => {
    expect(quotationTotal(goodQuotation)).toBe(4_500_000);
  });
  it('accepts a good quotation', () => {
    expect(quotationSchema.safeParse(goodQuotation).success).toBe(true);
  });
  it('rejects a zero total', () => {
    expect(quotationSchema.safeParse({ ...goodQuotation, labourKobo: 0, materialsKobo: 0, transportKobo: 0 }).success).toBe(false);
  });
  it('requires a description for "other" charges', () => {
    expect(quotationSchema.safeParse({ ...goodQuotation, otherKobo: 100_000 }).success).toBe(false);
    expect(quotationSchema.safeParse({ ...goodQuotation, otherKobo: 100_000, otherDescription: 'Disposal' }).success).toBe(true);
  });
  it('rejects past dates', () => {
    expect(quotationSchema.safeParse({ ...goodQuotation, proposedStartDate: '2020-01-01' }).success).toBe(false);
    expect(quotationSchema.safeParse({ ...goodQuotation, validUntil: '2020-01-01' }).success).toBe(false);
  });
  it('rejects a non-integer amount (money is whole kobo)', () => {
    expect(quotationSchema.safeParse({ ...goodQuotation, labourKobo: 1000.5 }).success).toBe(false);
  });
});

describe('service request validation', () => {
  const good = {
    serviceId: 1,
    addressId: id,
    title: 'Leaking kitchen pipe',
    description: 'Water drips under the sink all day.',
    preferredDate: FUTURE,
    preferredTime: 'morning',
    budgetMinKobo: 1_000_000,
    budgetMaxKobo: 3_000_000,
    budgetFlexible: false,
    isEmergency: false,
    targetBusinessId: null,
  };
  it('accepts a good request', () => {
    const result = createRequestSchema.safeParse(good);

expect(result.success).toBe(true);
  });
  it('rejects a minimum budget above the maximum', () => {
    expect(createRequestSchema.safeParse({ ...good, budgetMinKobo: 5_000_000 }).success).toBe(false);
  });
  it('rejects a past preferred date and a too-short description', () => {
    expect(createRequestSchema.safeParse({ ...good, preferredDate: '2020-01-01' }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...good, description: 'broken' }).success).toBe(false);
  });
});

describe('booking status input', () => {
  it('needs a name when assigning a professional', () => {
    expect(bookingStatusSchema.safeParse({ status: 'professional_assigned' }).success).toBe(false);
    expect(bookingStatusSchema.safeParse({ status: 'professional_assigned', assignedTo: 'Emeka' }).success).toBe(true);
  });
  it('never accepts customer_confirmed from a business', () => {
    expect(bookingStatusSchema.safeParse({ status: 'customer_confirmed' }).success).toBe(false);
  });
});

describe('media type detection (real bytes)', () => {
  const bytes = (b: number[]) => Buffer.concat([Buffer.from(b), Buffer.alloc(16)]);
  const ftyp = (brand: string) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`), Buffer.alloc(16)]);

  it('accepts photos and MP4, MOV and WebM videos', () => {
    expect(detectMedia(bytes([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ kind: 'image', mime: 'image/jpeg' });
    expect(detectMedia(ftyp('isom'))?.kind).toBe('video');
    expect(detectMedia(ftyp('qt  '))?.kind).toBe('video');
    expect(detectMedia(bytes([0x1a, 0x45, 0xdf, 0xa3]))?.mime).toBe('video/webm');
  });
  it('rejects PDFs, executables and HEIC images', () => {
    expect(detectMedia(bytes([0x25, 0x50, 0x44, 0x46]))).toBeNull();
    expect(detectMedia(bytes([0x4d, 0x5a, 0x90, 0x00]))).toBeNull();
    expect(detectMedia(ftyp('heic'))).toBeNull();
  });
});

describe('Phase 5 access control', () => {
  it('requires login', async () => {
    expect((await request(app).get('/api/v1/customer/requests')).status).toBe(401);
    expect((await request(app).get('/api/v1/business/requests')).status).toBe(401);
  });

  it('keeps each role on its own side', async () => {
    const send = (method: 'get' | 'post', path: string, role: 'customer' | 'business') =>
      request(app)[method](path).set('Authorization', bearer(role));

    expect((await send('get', '/api/v1/customer/requests', 'business')).status).toBe(403);
    expect((await send('get', '/api/v1/business/requests', 'customer')).status).toBe(403);
    expect((await send('post', `/api/v1/customer/quotations/${id}/accept`, 'business')).status).toBe(403);
    expect((await send('post', `/api/v1/business/bookings/${id}/status`, 'customer')).status).toBe(403);
  });

  it('rejects bad input before touching the database', async () => {
    const asCustomer = await request(app).post('/api/v1/customer/requests').set('Authorization', bearer('customer')).send({});
    expect(asCustomer.status).toBe(400);

    const badStatus = await request(app)
      .post(`/api/v1/business/bookings/${id}/status`)
      .set('Authorization', bearer('business'))
      .send({ status: 'customer_confirmed' });
    expect(badStatus.status).toBe(400);

    const badId = await request(app).get('/api/v1/customer/requests/not-a-uuid').set('Authorization', bearer('customer'));
    expect(badId.status).toBe(400);
  });

  it('requires a reason to cancel a booking', async () => {
    const res = await request(app)
      .post(`/api/v1/customer/bookings/${id}/cancel`)
      .set('Authorization', bearer('customer'))
      .send({});
    expect(res.status).toBe(400);
  });
});