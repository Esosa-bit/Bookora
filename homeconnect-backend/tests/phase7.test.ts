import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { bookingReminderEmail, newQuotationEmail } from '../src/templates/emailTemplates';
import { addDays, lagosToday, tomorrowInLagos } from '../src/utils/date';
import { signAccessToken } from '../src/utils/jwt';
import { sendMessageSchema, startWithBusinessSchema } from '../src/validators/message.validators';

const id = '550e8400-e29b-41d4-a716-446655440000';
const as = (role: 'customer' | 'business' | 'admin') => `Bearer ${signAccessToken(id, role)}`;

describe('message validation', () => {
  it('trims and accepts a normal message', () => {
    const parsed = sendMessageSchema.parse({ body: '  Hello, is Tuesday okay?  ' });
    expect(parsed.body).toBe('Hello, is Tuesday okay?');
  });
  it('rejects an empty or whitespace-only message', () => {
    expect(sendMessageSchema.safeParse({ body: '' }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ body: '    ' }).success).toBe(false);
  });
  it('allows exactly 2,000 characters but not 2,001', () => {
    expect(sendMessageSchema.safeParse({ body: 'a'.repeat(2000) }).success).toBe(true);
    expect(sendMessageSchema.safeParse({ body: 'a'.repeat(2001) }).success).toBe(false);
  });
  it('needs real ids when starting a conversation', () => {
    expect(startWithBusinessSchema.safeParse({ businessId: 'nope' }).success).toBe(false);
    expect(startWithBusinessSchema.safeParse({ businessId: id }).success).toBe(true);
  });
});

describe('messaging and notification endpoints: access control', () => {
  it('requires login', async () => {
    expect((await request(app).get('/api/v1/messages/conversations')).status).toBe(401);
    expect((await request(app).get('/api/v1/notifications')).status).toBe(401);
    expect((await request(app).post('/api/v1/notifications/read-all')).status).toBe(401);
  });

  it('keeps admins out of customer conversations', async () => {
    const res = await request(app).get('/api/v1/messages/conversations').set('Authorization', as('admin'));
    expect(res.status).toBe(403);
  });

  it('rejects bad input before touching the database', async () => {
    const send = (body: unknown, conversationId = id) =>
      request(app).post(`/api/v1/messages/conversations/${conversationId}/messages`).set('Authorization', as('customer')).send(body as object);

    expect((await send({ body: '' })).status).toBe(400);
    expect((await send({ body: 'hi' }, 'not-a-uuid')).status).toBe(400);

    const start = await request(app)
      .post('/api/v1/messages/conversations/with-business')
      .set('Authorization', as('customer'))
      .send({ businessId: 'nope' });
    expect(start.status).toBe(400);

    const badNotification = await request(app).post('/api/v1/notifications/not-a-uuid/read').set('Authorization', as('customer'));
    expect(badNotification.status).toBe(400);
  });

  it('stops a business starting a conversation the customer-only way, and the reverse', async () => {
    const asBusiness = await request(app)
      .post('/api/v1/messages/conversations/with-business')
      .set('Authorization', as('business'))
      .send({ businessId: id });
    expect(asBusiness.status).toBe(403);

    const asCustomer = await request(app)
      .post('/api/v1/messages/conversations/about-request')
      .set('Authorization', as('customer'))
      .send({ requestId: id });
    expect(asCustomer.status).toBe(403);
  });
});

describe('emails never carry raw HTML from user content', () => {
  it('escapes a hostile name and title', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const quote = newQuotationEmail(evil, { businessName: evil, requestTitle: evil, total: '₦10,000' }, 'http://localhost/x');
    const reminder = bookingReminderEmail(evil, { title: evil, when: 'Monday', otherParty: evil }, 'http://localhost/x');
    for (const html of [quote.html, reminder.html]) {
      expect(html).not.toContain('<img');
      expect(html).toContain('&lt;img');
    }
  });
});

describe('reminder dates', () => {
  it('works out tomorrow across month, year and leap-day boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-31', 1)).toBe('2026-04-01');
  });
  it('tomorrow is exactly one day after today', () => {
    expect(tomorrowInLagos()).toBe(addDays(lagosToday(), 1));
    expect(tomorrowInLagos() > lagosToday()).toBe(true);
  });
});