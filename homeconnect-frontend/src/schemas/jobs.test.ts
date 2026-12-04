import { describe, expect, it } from 'vitest';
import { quotationFormSchema } from './quotation';
import { requestFormSchema } from './request';

const goodQuote = {
  labour: '30000', materials: '10000', transport: '5000', other: '',
  otherDescription: '', durationDays: '2', proposedStartDate: '2999-01-01', validUntil: '2999-01-01', notes: '', terms: '',
};

const goodRequest = {
  categoryId: 1, serviceId: 2, addressId: 'abc', title: 'Leaking pipe', description: 'Water under the sink',
  preferredDate: '', preferredTime: 'flexible', budgetMin: '', budgetMax: '', budgetFlexible: false, isEmergency: false,
} as const;

describe('quotationFormSchema', () => {
  it('accepts a good quotation', () => {
    expect(quotationFormSchema.safeParse(goodQuote).success).toBe(true);
  });
  it('rejects a zero total', () => {
    expect(quotationFormSchema.safeParse({ ...goodQuote, labour: '', materials: '', transport: '' }).success).toBe(false);
  });
  it('requires a description for other charges', () => {
    expect(quotationFormSchema.safeParse({ ...goodQuote, other: '2000' }).success).toBe(false);
  });
  it('rejects a bad duration and past dates', () => {
    expect(quotationFormSchema.safeParse({ ...goodQuote, durationDays: '0' }).success).toBe(false);
    expect(quotationFormSchema.safeParse({ ...goodQuote, validUntil: '2020-01-01' }).success).toBe(false);
  });
});

describe('requestFormSchema', () => {
  it('accepts a good request with no optional fields', () => {
    expect(requestFormSchema.safeParse(goodRequest).success).toBe(true);
  });
  it('rejects a maximum budget below the minimum', () => {
    expect(requestFormSchema.safeParse({ ...goodRequest, budgetMin: '50000', budgetMax: '10000' }).success).toBe(false);
  });
  it('needs a chosen address and service', () => {
    expect(requestFormSchema.safeParse({ ...goodRequest, addressId: '' }).success).toBe(false);
    expect(requestFormSchema.safeParse({ ...goodRequest, serviceId: 0 }).success).toBe(false);
  });
});