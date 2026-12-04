import { db, type Db } from '../pool';
import type { Role } from '../../types/auth';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  phone: string;
  role: Role;
  status: 'active' | 'suspended';
  email_verified_at: Date | null;
  last_login_at: Date | null;
  created_at: Date;
}

// Fixed column list (a constant, never user input).
const COLUMNS =
  'id, email, password_hash, full_name, phone, role, status, email_verified_at, last_login_at, created_at';

export async function findUserByEmail(email: string, d: Db = db): Promise<UserRow | null> {
  const result = await d.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE email = $1`, [email]);
  return result.rows[0] ?? null;
}

export async function findUserById(id: string, d: Db = db): Promise<UserRow | null> {
  const result = await d.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return result.rows[0] ?? null;
}

export async function createUser(
  input: { email: string; passwordHash: string; fullName: string; phone: string; role: Role },
  d: Db = db,
): Promise<UserRow> {
  const result = await d.query<UserRow>(
    `INSERT INTO users (email, password_hash, full_name, phone, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${COLUMNS}`,
    [input.email, input.passwordHash, input.fullName, input.phone, input.role],
  );
  const row = result.rows[0];
  if (!row) throw new Error('User insert returned no row');
  return row;
}

export async function updatePassword(userId: string, passwordHash: string, d: Db = db): Promise<void> {
  await d.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
    passwordHash,
    userId,
  ]);
}

export async function markEmailVerified(userId: string, d: Db = db): Promise<void> {
  await d.query(
    'UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()), updated_at = NOW() WHERE id = $1',
    [userId],
  );
}

export async function touchLastLogin(userId: string, d: Db = db): Promise<void> {
  await d.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [userId]);
}