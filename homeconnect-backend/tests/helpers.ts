import { signAccessToken } from '../src/utils/jwt';

export const signJwtForTest = (userId: string, role: 'customer' | 'business' | 'admin'): string =>
  signAccessToken(userId, role);