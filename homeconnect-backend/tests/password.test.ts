import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/utils/password';
import { csrfTokenFor } from '../src/utils/crypto';

describe('password hashing', () => {
  it('never stores the plain password and verifies correctly', async () => {
    const hash = await hashPassword('Passw0rdX');
    expect(hash).not.toContain('Passw0rdX');
    expect(hash.startsWith('$2')).toBe(true);
    expect(await verifyPassword('Passw0rdX', hash)).toBe(true);
    expect(await verifyPassword('wrong-password1', hash)).toBe(false);
  });

  it('produces a different hash each time (salted)', async () => {
    expect(await hashPassword('Passw0rdX')).not.toBe(await hashPassword('Passw0rdX'));
  });
});

describe('csrf token', () => {
  it('is deterministic per refresh token and different across tokens', () => {
    expect(csrfTokenFor('abc')).toBe(csrfTokenFor('abc'));
    expect(csrfTokenFor('abc')).not.toBe(csrfTokenFor('abd'));
  });
});