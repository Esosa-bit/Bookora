import { describe, expect, it } from 'vitest';
import { registerSchema } from './auth';

const valid = {
  role: 'customer',
  fullName: 'Ada Obi',
  email: 'ada@example.com',
  phone: '08031234567',
  password: 'Passw0rdX',
  confirmPassword: 'Passw0rdX',
  stateId: 25,
  lgaId: 250,
  neighbourhood: 'Ikeja GRA',
  businessName: '',
  businessType: 'individual',
  address: '',
} as const;

describe('registerSchema', () => {
  it('accepts a valid customer', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });
  it('rejects a weak password', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'short', confirmPassword: 'short' }).success).toBe(false);
  });
  it('rejects mismatched passwords', () => {
    expect(registerSchema.safeParse({ ...valid, confirmPassword: 'Different1' }).success).toBe(false);
  });
  it('rejects an invalid phone number', () => {
    expect(registerSchema.safeParse({ ...valid, phone: '12345' }).success).toBe(false);
  });
  it('requires a state and LGA to be chosen', () => {
    expect(registerSchema.safeParse({ ...valid, stateId: 0 }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, lgaId: 0 }).success).toBe(false);
  });
  it('requires business details only for businesses', () => {
    expect(registerSchema.safeParse({ ...valid, role: 'business' }).success).toBe(false);
    expect(
      registerSchema.safeParse({ ...valid, role: 'business', businessName: 'Ade Plumbing', address: '12 Allen Avenue' })
        .success,
    ).toBe(true);
  });
});