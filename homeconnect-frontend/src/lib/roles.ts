import type { Role } from '@/schemas/auth';

export const roleHome: Record<Role, string> = {
  customer: '/customer',
  business: '/business',
  admin: '/admin',
};