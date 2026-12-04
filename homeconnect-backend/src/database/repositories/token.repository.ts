import { db, type Db } from '../pool';

export interface RefreshTokenRow {
  id: string;
  user_id: string;
  family_id: string;
  expires_at: Date;
  revoked_at: Date | null;
}

// ---------- Refresh tokens ----------

export async function insertRefreshToken(
  input: {
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
    userAgent: string | null;
    ipAddress: string | null;
  },
  d: Db = db,
): Promise<void> {
  await d.query(
    `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at, user_agent, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [input.userId, input.familyId, input.tokenHash, input.expiresAt, input.userAgent, input.ipAddress],
  );
}

/** Locks the row; only call inside a transaction. */
export async function findRefreshTokenByHash(hash: string, d: Db): Promise<RefreshTokenRow | null> {
  const result = await d.query<RefreshTokenRow>(
    `SELECT id, user_id, family_id, expires_at, revoked_at
     FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE`,
    [hash],
  );
  return result.rows[0] ?? null;
}

export async function revokeRefreshToken(id: string, d: Db = db): Promise<void> {
  await d.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL', [id]);
}

export async function revokeFamily(familyId: string, d: Db = db): Promise<void> {
  await d.query(
    'UPDATE refresh_tokens SET revoked_at = NOW() WHERE family_id = $1 AND revoked_at IS NULL',
    [familyId],
  );
}

export async function revokeFamilyByTokenHash(hash: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE refresh_tokens SET revoked_at = NOW()
     WHERE revoked_at IS NULL
       AND family_id = (SELECT family_id FROM refresh_tokens WHERE token_hash = $1)`,
    [hash],
  );
}

export async function revokeAllRefreshTokensForUser(userId: string, d: Db = db): Promise<void> {
  await d.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [
    userId,
  ]);
}

// ---------- Email verification tokens ----------

export async function deleteUnusedVerificationTokens(userId: string, d: Db = db): Promise<void> {
  await d.query('DELETE FROM email_verification_tokens WHERE user_id = $1 AND used_at IS NULL', [userId]);
}

export async function insertVerificationToken(
  userId: string,
  tokenHash: string,
  expiresAt: Date,
  d: Db = db,
): Promise<void> {
  await d.query(
    'INSERT INTO email_verification_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [userId, tokenHash, expiresAt],
  );
}

/** Marks the token used and returns the user id, or null if invalid, used or expired. */
export async function consumeVerificationToken(tokenHash: string, d: Db = db): Promise<string | null> {
  const result = await d.query<{ user_id: string }>(
    `UPDATE email_verification_tokens SET used_at = NOW()
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
     RETURNING user_id`,
    [tokenHash],
  );
  return result.rows[0]?.user_id ?? null;
}

// ---------- Password reset tokens ----------

export async function deleteUnusedResetTokens(userId: string, d: Db = db): Promise<void> {
  await d.query('DELETE FROM password_reset_tokens WHERE user_id = $1 AND used_at IS NULL', [userId]);
}

export async function insertResetToken(
  userId: string,
  tokenHash: string,
  expiresAt: Date,
  d: Db = db,
): Promise<void> {
  await d.query('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)', [
    userId,
    tokenHash,
    expiresAt,
  ]);
}

export async function consumeResetToken(tokenHash: string, d: Db = db): Promise<string | null> {
  const result = await d.query<{ user_id: string }>(
    `UPDATE password_reset_tokens SET used_at = NOW()
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
     RETURNING user_id`,
    [tokenHash],
  );
  return result.rows[0]?.user_id ?? null;
}