import * as directory from '../database/repositories/adminDirectory.repository';
import * as businesses from '../database/repositories/business.repository';
import * as tokens from '../database/repositories/token.repository';
import * as users from '../database/repositories/user.repository';
import { AppError } from '../utils/AppError';
import { likePattern } from '../utils/like';
import { logActivity } from './activity.service';

interface ListInput {
  q?: string | undefined;
  status?: string | undefined;
  verification?: string | undefined;
  page: number;
  pageSize: number;
}

const meta = (page: number, pageSize: number, total: number) => ({ page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) });

export async function listUsers(role: 'customer' | 'business', input: ListInput) {
  const rows = await directory.listUsers({
    role,
    pattern: likePattern(input.q),
    status: input.status === 'active' || input.status === 'suspended' ? input.status : null,
    verification: role === 'business' && input.verification ? input.verification : null,
    limit: input.pageSize,
    offset: (input.page - 1) * input.pageSize,
  });
  const total = rows[0]?.total ?? 0;
  return { users: rows.map(({ total: _total, ...row }) => row), meta: meta(input.page, input.pageSize, total) };
}

/** Suspends an account: no new logins, and every refresh session is ended at once. */
export async function setUserStatus(adminId: string, userId: string, status: 'active' | 'suspended', reason?: string): Promise<void> {
  if (adminId === userId) throw AppError.badRequest('You cannot change your own account here');
  const user = await users.findUserById(userId);
  if (!user) throw AppError.notFound('User not found');
  if (user.role === 'admin') throw AppError.forbidden('Admin accounts cannot be suspended from here');

  await directory.setUserStatus(userId, status);
  if (status === 'suspended') await tokens.revokeAllRefreshTokensForUser(userId);
  await logActivity({
    actorId: adminId,
    actorRole: 'admin',
    action: status === 'suspended' ? 'user.suspended' : 'user.reactivated',
    entityType: 'user',
    entityId: userId,
    details: reason ? { reason } : {},
  });
}

export async function suspendVerification(adminId: string, businessId: string): Promise<void> {
  if (!(await businesses.findById(businessId))) throw AppError.notFound('Business not found');
  await directory.suspendBusinessVerification(businessId);
  await logActivity({ actorId: adminId, actorRole: 'admin', action: 'verification.suspended', entityType: 'business', entityId: businessId });
}

export async function resetVerification(adminId: string, businessId: string): Promise<void> {
  if (!(await directory.resetBusinessVerification(businessId))) throw AppError.conflict('Only a suspended verification can be reset');
  await logActivity({ actorId: adminId, actorRole: 'admin', action: 'verification.reset', entityType: 'business', entityId: businessId });
}

export async function listBookings(input: ListInput) {
  const rows = await directory.listBookings({ status: input.status ? input.status : null, pattern: likePattern(input.q), limit: input.pageSize, offset: (input.page - 1) * input.pageSize });
  const total = rows[0]?.total ?? 0;
  return { bookings: rows.map(({ total: _total, ...row }) => row), meta: meta(input.page, input.pageSize, total) };
}

export async function listQuotations(input: ListInput) {
  const rows = await directory.listQuotations({ status: input.status ? input.status : null, pattern: likePattern(input.q), limit: input.pageSize, offset: (input.page - 1) * input.pageSize });
  const total = rows[0]?.total ?? 0;
  return { quotations: rows.map(({ total: _total, ...row }) => row), meta: meta(input.page, input.pageSize, total) };
}

export async function overview() {
  return directory.overview();
}

export async function reports(days: number) {
  const [series, categories, byStatus] = await Promise.all([directory.dailySeries(days), directory.topCategories(days), directory.bookingsByStatus()]);
  return { days, series, topCategories: categories, bookingsByStatus: byStatus };
}