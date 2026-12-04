import { describe, expect, it } from 'vitest';
import { serviceFormSchema } from './service';

const valid = {
  categoryId: 1,
  serviceId: 1,
  pricingType: 'range',
  priceMin: '10000',
  priceMax: '25000',
  inspectionFee: '',
  emergencyFee: '',
  materialsIncluded: false,
  notes: '',
  isActive: true,
} as const;

describe('serviceFormSchema', () => {
  it('accepts a valid range', () => {
    expect(serviceFormSchema.safeParse(valid).success).toBe(true);
  });
  it('rejects a range whose highest price is below the lowest', () => {
    expect(serviceFormSchema.safeParse({ ...valid, priceMax: '5000' }).success).toBe(false);
  });
  it('needs no price for quotation-only', () => {
    expect(serviceFormSchema.safeParse({ ...valid, pricingType: 'quote', priceMin: '', priceMax: '' }).success).toBe(true);
  });
  it('requires a price for fixed pricing', () => {
    expect(serviceFormSchema.safeParse({ ...valid, pricingType: 'fixed', priceMin: '' }).success).toBe(false);
  });
  it('requires the category and service to be chosen', () => {
    expect(serviceFormSchema.safeParse({ ...valid, serviceId: 0 }).success).toBe(false);
  });
});