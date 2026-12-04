import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { signAccessToken } from '../src/utils/jwt';
import { likePattern } from '../src/utils/like';
import {
  announcementSchema, categorySchema, featuredSchema, planSchema, settingsSchema,
} from '../src/validators/admin.validators';
import { contactSchema, createTicketSchema } from '../src/validators/support.validators';

const id = '11111111-1111-1111-1111-111111111111';
const as = (role: 'customer' | 'business' | 'admin') => `Bearer ${signAccessToken(id, role)}`;

describe('search text from an admin', () => {
  it('treats wildcard characters as plain text', () => {
    expect(likePattern('50%_off')).toBe('%50\\%\\_off%');
    expect(likePattern('  ')).toBeNull();
    expect(likePattern(undefined)).toBeNull();
  });
});

describe('admin input validation', () => {
  it('categories need a clean web name', () => {
    const good = { name: 'Nail Technicians', slug: 'nail-techs', description: '', icon: 'Sparkles', sortOrder: 1, isActive: true };
    expect(categorySchema.safeParse(good).success).toBe(true);
    expect(categorySchema.safeParse({ ...good, slug: 'Has Spaces!' }).success).toBe(false);
  });

  it('settings need a real email', () => {
    const good = { siteName: 'Bookora', supportEmail: 'help@example.com', supportPhone: '', officeAddress: '' };
    expect(settingsSchema.safeParse(good).success).toBe(true);
    expect(settingsSchema.safeParse({ ...good, supportEmail: 'nope' }).success).toBe(false);
  });

  it('plans use whole kobo and sensible limits', () => {
    const good = { name: 'Pro', priceKobo: 500_000, featuredSlots: 1, description: '', isActive: true };
    expect(planSchema.safeParse(good).success).toBe(true);
    expect(planSchema.safeParse({ ...good, priceKobo: 10.5 }).success).toBe(false);
    expect(planSchema.safeParse({ ...good, featuredSlots: -1 }).success).toBe(false);
  });

  it('a featured listing cannot end before it starts', () => {
    const good = { businessId: id, startsOn: '2030-01-10', endsOn: '2030-02-10' };
    expect(featuredSchema.safeParse(good).success).toBe(true);
    expect(featuredSchema.safeParse({ ...good, endsOn: '2030-01-01' }).success).toBe(false);
    expect(featuredSchema.safeParse({ ...good, startsOn: '2030-13-45' }).success).toBe(false);
  });

  it('announcements go to a known audience', () => {
    expect(announcementSchema.safeParse({ title: 'Maintenance', body: 'We will be down briefly.', audience: 'all' }).success).toBe(true);
    expect(announcementSchema.safeParse({ title: 'Maintenance', body: 'We will be down briefly.', audience: 'admins' }).success).toBe(false);
  });

  it('support forms need real content', () => {
    expect(contactSchema.safeParse({ name: 'Ada', email: 'ada@example.com', subject: 'A question', body: 'How do I join as a provider?' }).success).toBe(true);
    expect(contactSchema.safeParse({ name: 'Ada', email: 'bad', subject: 'A question', body: 'How do I join as a provider?' }).success).toBe(false);
    expect(createTicketSchema.safeParse({ subject: 'Help', category: 'payment', body: 'short' }).success).toBe(false);
  });
});

describe('admin endpoints: access control', () => {
  const paths = [
    '/overview', '/reports', '/customers', '/businesses', '/bookings', '/quotations', '/catalog',
    '/locations/states', '/faqs', '/settings', '/announcements', '/plans', '/featured', '/support',
  ];

  it('requires an admin for every one of them', async () => {
    for (const path of paths) {
      const url = `/api/v1/admin${path}`;
      expect((await request(app).get(url)).status, `${path} (no token)`).toBe(401);
      expect((await request(app).get(url).set('Authorization', as('customer'))).status, `${path} (customer)`).toBe(403);
      expect((await request(app).get(url).set('Authorization', as('business'))).status, `${path} (business)`).toBe(403);
    }
  });

  it('rejects bad input before touching the database', async () => {
    const admin = (method: 'post' | 'put', path: string, body: unknown) =>
      request(app)[method](`/api/v1/admin${path}`).set('Authorization', as('admin')).send(body as object);

    expect((await admin('put', '/settings', { siteName: 'X', supportEmail: 'bad', supportPhone: '', officeAddress: '' })).status).toBe(400);
    expect((await admin('post', '/featured', { businessId: id, startsOn: '2030-02-01', endsOn: '2030-01-01' })).status).toBe(400);
    expect((await admin('post', '/announcements', { title: 'Hi there', body: 'Some text here', audience: 'everyone' })).status).toBe(400);
    expect((await admin('post', '/categories', { name: 'A', slug: 'bad slug', description: '', icon: '', sortOrder: 0, isActive: true })).status).toBe(400);
    expect((await admin('put', '/plans/abc', { name: 'Pro', priceKobo: 1, featuredSlots: 1, description: '', isActive: true })).status).toBe(400);
    expect((await request(app).get('/api/v1/admin/reports?days=1').set('Authorization', as('admin'))).status).toBe(400);
  });
});

describe('support, public and business endpoints', () => {
  it('lets visitors use the contact form, but only with valid input', async () => {
    const res = await request(app).post('/api/v1/support/contact').send({ name: 'A', email: 'bad', subject: 'x', body: 'y' });
    expect(res.status).toBe(400);
  });

  it('keeps tickets for logged-in customers and businesses only', async () => {
    expect((await request(app).get('/api/v1/support/tickets')).status).toBe(401);
    expect((await request(app).get('/api/v1/support/tickets').set('Authorization', as('admin'))).status).toBe(403);
    const bad = await request(app).post('/api/v1/support/tickets').set('Authorization', as('customer')).send({ subject: 'x' });
    expect(bad.status).toBe(400);
  });

  it('shows a business its own subscription page only', async () => {
    expect((await request(app).get('/api/v1/business/subscription').set('Authorization', as('customer'))).status).toBe(403);
    expect((await request(app).get('/api/v1/business/subscription')).status).toBe(401);
  });

  it('applies the same validation to the Sponsored slot as to search', async () => {
    expect((await request(app).get('/api/v1/search/sponsored?budgetMin=3000000&budgetMax=1000000')).status).toBe(400);
    expect((await request(app).get('/api/v1/search/sponsored?lgaId=5')).status).toBe(400);
  });
});