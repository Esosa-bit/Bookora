import crypto from 'node:crypto';
import { env } from '../config/env';
import { db, withTransaction, type Db } from '../database/pool';
import * as tokens from '../database/repositories/token.repository';
import * as users from '../database/repositories/user.repository';
import type { UserRow } from '../database/repositories/user.repository';
import { passwordResetEmail, verificationEmail } from '../templates/emailTemplates';
import type { PublicUser } from '../types/auth';
import { AppError } from '../utils/AppError';
import { csrfTokenFor, generateToken, sha256 } from '../utils/crypto';
import { signAccessToken } from '../utils/jwt';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../utils/password';
import type { LoginInput, RegisterInput } from '../validators/auth.validators';
import { sendEmail } from './email.service';
import * as businesses from '../database/repositories/business.repository';
import * as customers from '../database/repositories/customer.repository';
import { assertLgaInState } from './location.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = DAY_MS;
const RESET_TTL_MS = 60 * 60 * 1000;
/** A just-rotated token reused within this window is treated as a race, not theft. */
const REUSE_GRACE_MS = 10_000;

export interface RequestMeta {
  userAgent?: string | undefined;
  ip?: string | undefined;
}

export interface AuthSession {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    emailVerified: row.email_verified_at !== null,
    createdAt: row.created_at,
  };
}

async function issueSession(
  user: UserRow,
  meta: RequestMeta,
  d: Db = db,
  familyId: string = crypto.randomUUID(),
): Promise<AuthSession> {
  const refreshToken = generateToken();
  await tokens.insertRefreshToken(
    {
      userId: user.id,
      familyId,
      tokenHash: sha256(refreshToken), // only the hash is stored
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS),
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ip ?? null,
    },
    d,
  );
  return {
    user: toPublicUser(user),
    accessToken: signAccessToken(user.id, user.role),
    refreshToken,
    csrfToken: csrfTokenFor(refreshToken),
  };
}

async function sendVerificationEmail(user: Pick<UserRow, 'id' | 'email' | 'full_name'>): Promise<void> {
  const token = generateToken();
  await tokens.deleteUnusedVerificationTokens(user.id);
  await tokens.insertVerificationToken(user.id, sha256(token), new Date(Date.now() + VERIFY_TTL_MS));
  const link = `${env.FRONTEND_URL}/verify-email?token=${token}`;
  await sendEmail({ to: user.email, ...verificationEmail(user.full_name, link), devLink: link });
}

export async function register(input: RegisterInput, meta: RequestMeta): Promise<AuthSession> {
  if (await users.findUserByEmail(input.email)) {
    throw AppError.conflict('An account with this email already exists');
  }
  await assertLgaInState(input.stateId, input.lgaId);

  const passwordHash = await hashPassword(input.password);

  let user: UserRow;
  try {
    user = await withTransaction(async (tx) => {
      const created = await users.createUser(
        {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          phone: input.phone,
          role: input.role,
        },
        tx,
      );

      if (input.role === 'customer') {
        await customers.createProfile(
          created.id,
          { stateId: input.stateId, lgaId: input.lgaId, neighbourhood: input.neighbourhood },
          tx,
        );
      } else {
        const businessId = await businesses.createBusiness(
          {
            userId: created.id,
            businessName: input.businessName,
            businessType: input.businessType,
            stateId: input.stateId,
            lgaId: input.lgaId,
            neighbourhood: input.neighbourhood,
            address: input.address,
            contactPhone: input.phone,
            contactEmail: input.email,
          },
          tx,
        );
        // A new business starts out covering just its own LGA.
        await businesses.replaceCoverage(businessId, [{ stateId: input.stateId, lgaId: input.lgaId }], tx);
      }
      return created;
    });
  } catch (error) {
    // Two simultaneous sign-ups with the same email: the database unique constraint wins.
    if ((error as { code?: string }).code === '23505') {
      throw AppError.conflict('An account with this email already exists');
    }
    throw error;
  }

  const session = await issueSession(user, meta);
  await sendVerificationEmail(user);
  return session;
}

export async function login(input: LoginInput, meta: RequestMeta): Promise<AuthSession> {
  const user = await users.findUserByEmail(input.email);
  // Always run bcrypt, even for unknown emails, so timing doesn't reveal which emails exist.
  const passwordOk = await verifyPassword(input.password, user?.password_hash ?? DUMMY_HASH);

  if (!user || !passwordOk) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  }
  if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended. Contact support.');
  }

  await users.touchLastLogin(user.id);
  return issueSession(user, meta);
}

type RefreshOutcome = { ok: true; session: AuthSession } | { ok: false };

export async function refresh(rawToken: string, meta: RequestMeta): Promise<AuthSession> {
  // We return a result instead of throwing inside the transaction, so that
  // "revoke the whole family" is committed rather than rolled back.
  const outcome = await withTransaction<RefreshOutcome>(async (tx) => {
    const row = await tokens.findRefreshTokenByHash(sha256(rawToken), tx);
    if (!row) return { ok: false };

    if (row.revoked_at) {
      // An old token being replayed means it may have been stolen: kill the whole session family.
      if (Date.now() - row.revoked_at.getTime() > REUSE_GRACE_MS) {
        await tokens.revokeFamily(row.family_id, tx);
      }
      return { ok: false };
    }
    if (row.expires_at.getTime() <= Date.now()) return { ok: false };

    const user = await users.findUserById(row.user_id, tx);
    if (!user || user.status !== 'active') {
      await tokens.revokeFamily(row.family_id, tx);
      return { ok: false };
    }

    await tokens.revokeRefreshToken(row.id, tx); // rotation: old token is now dead
    return { ok: true, session: await issueSession(user, meta, tx, row.family_id) };
  });

  if (!outcome.ok) throw AppError.unauthorized('Your session has expired. Please log in again.');
  return outcome.session;
}

export async function logout(rawToken: string | undefined): Promise<void> {
  if (rawToken) await tokens.revokeFamilyByTokenHash(sha256(rawToken));
}

export async function getMe(userId: string): Promise<PublicUser> {
  const user = await users.findUserById(userId);
  if (!user || user.status !== 'active') throw AppError.unauthorized();
  return toPublicUser(user);
}

export async function verifyEmail(rawToken: string): Promise<void> {
  await withTransaction(async (tx) => {
    const userId = await tokens.consumeVerificationToken(sha256(rawToken), tx);
    if (!userId) throw new AppError(400, 'INVALID_TOKEN', 'This link is invalid or has expired');
    await users.markEmailVerified(userId, tx);
  });
}

export async function resendVerification(userId: string): Promise<void> {
  const user = await users.findUserById(userId);
  if (!user) throw AppError.unauthorized();
  if (user.email_verified_at) throw AppError.conflict('Your email is already verified');
  await sendVerificationEmail(user);
}

/** Always resolves quietly, so the response never reveals whether an email is registered. */
export async function forgotPassword(email: string): Promise<void> {
  const user = await users.findUserByEmail(email);
  if (!user || user.status !== 'active') return;

  const token = generateToken();
  await tokens.deleteUnusedResetTokens(user.id);
  await tokens.insertResetToken(user.id, sha256(token), new Date(Date.now() + RESET_TTL_MS));
  const link = `${env.FRONTEND_URL}/reset-password?token=${token}`;
  await sendEmail({ to: user.email, ...passwordResetEmail(user.full_name, link), devLink: link });
}

export async function resetPassword(rawToken: string, newPassword: string): Promise<void> {
  const passwordHash = await hashPassword(newPassword);
  await withTransaction(async (tx) => {
    const userId = await tokens.consumeResetToken(sha256(rawToken), tx);
    if (!userId) throw new AppError(400, 'INVALID_TOKEN', 'This link is invalid or has expired');
    await users.updatePassword(userId, passwordHash, tx);
    // Changing the password signs the user out everywhere.
    await tokens.revokeAllRefreshTokensForUser(userId, tx);
  });
}