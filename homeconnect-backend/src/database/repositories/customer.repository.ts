import { db, type Db } from '../pool';

export interface CustomerProfileDto {
  fullName: string;
  email: string;
  phone: string;
  stateId: number;
  stateName: string;
  lgaId: number;
  lgaName: string;
  neighbourhood: string;
}

export interface AddressDto {
  id: string;
  label: string;
  stateId: number;
  stateName: string;
  lgaId: number;
  lgaName: string;
  neighbourhood: string;
  streetAddress: string;
  landmark: string | null;
  isDefault: boolean;
  createdAt: Date;
}

export interface AddressFields {
  label: string;
  stateId: number;
  lgaId: number;
  neighbourhood: string;
  streetAddress: string;
  landmark: string | null;
  isDefault: boolean;
}

interface LocationFields {
  stateId: number;
  lgaId: number;
  neighbourhood: string;
}

// ---------- Profile ----------

export async function findProfile(userId: string, d: Db = db): Promise<CustomerProfileDto | null> {
  const result = await d.query<CustomerProfileDto>(
    `SELECT u.full_name AS "fullName", u.email, u.phone,
            cp.state_id AS "stateId", s.name AS "stateName",
            cp.lga_id AS "lgaId", l.name AS "lgaName", cp.neighbourhood
     FROM customer_profiles cp
     JOIN users u ON u.id = cp.user_id
     JOIN states s ON s.id = cp.state_id
     JOIN lgas l ON l.id = cp.lga_id
     WHERE cp.user_id = $1`,
    [userId],
  );
  return result.rows[0] ?? null;
}

export async function createProfile(userId: string, loc: LocationFields, d: Db = db): Promise<void> {
  await d.query(
    'INSERT INTO customer_profiles (user_id, state_id, lga_id, neighbourhood) VALUES ($1, $2, $3, $4)',
    [userId, loc.stateId, loc.lgaId, loc.neighbourhood],
  );
}

export async function updateProfileLocation(userId: string, loc: LocationFields, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE customer_profiles
     SET state_id = $2, lga_id = $3, neighbourhood = $4, updated_at = NOW()
     WHERE user_id = $1`,
    [userId, loc.stateId, loc.lgaId, loc.neighbourhood],
  );
}

export async function updateUserBasics(userId: string, fullName: string, phone: string, d: Db = db): Promise<void> {
  await d.query('UPDATE users SET full_name = $2, phone = $3, updated_at = NOW() WHERE id = $1', [
    userId,
    fullName,
    phone,
  ]);
}

// ---------- Addresses ----------

const ADDRESS_SELECT = `
  SELECT a.id, a.label, a.state_id AS "stateId", s.name AS "stateName",
         a.lga_id AS "lgaId", l.name AS "lgaName", a.neighbourhood,
         a.street_address AS "streetAddress", a.landmark,
         a.is_default AS "isDefault", a.created_at AS "createdAt"
  FROM customer_addresses a
  JOIN states s ON s.id = a.state_id
  JOIN lgas l ON l.id = a.lga_id`;

export async function listAddresses(userId: string, d: Db = db): Promise<AddressDto[]> {
  const result = await d.query<AddressDto>(
    `${ADDRESS_SELECT} WHERE a.user_id = $1 ORDER BY a.is_default DESC, a.created_at DESC`,
    [userId],
  );
  return result.rows;
}

export async function findAddress(userId: string, id: string, d: Db = db): Promise<AddressDto | null> {
  const result = await d.query<AddressDto>(`${ADDRESS_SELECT} WHERE a.user_id = $1 AND a.id = $2`, [userId, id]);
  return result.rows[0] ?? null;
}

export async function countAddresses(userId: string, d: Db = db): Promise<number> {
  const result = await d.query<{ count: number }>(
    'SELECT COUNT(*)::int AS count FROM customer_addresses WHERE user_id = $1',
    [userId],
  );
  return result.rows[0]?.count ?? 0;
}

export async function clearDefaultAddress(userId: string, d: Db = db): Promise<void> {
  await d.query('UPDATE customer_addresses SET is_default = FALSE WHERE user_id = $1 AND is_default', [userId]);
}

export async function insertAddress(userId: string, a: AddressFields, d: Db = db): Promise<string> {
  const result = await d.query<{ id: string }>(
    `INSERT INTO customer_addresses
       (user_id, label, state_id, lga_id, neighbourhood, street_address, landmark, is_default)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [userId, a.label, a.stateId, a.lgaId, a.neighbourhood, a.streetAddress, a.landmark, a.isDefault],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Address insert returned no row');
  return row.id;
}

export async function updateAddress(userId: string, id: string, a: AddressFields, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE customer_addresses
     SET label = $3, state_id = $4, lga_id = $5, neighbourhood = $6,
         street_address = $7, landmark = $8, is_default = $9, updated_at = NOW()
     WHERE user_id = $1 AND id = $2`,
    [userId, id, a.label, a.stateId, a.lgaId, a.neighbourhood, a.streetAddress, a.landmark, a.isDefault],
  );
}

export async function deleteAddress(userId: string, id: string, d: Db = db): Promise<boolean> {
  const result = await d.query('DELETE FROM customer_addresses WHERE user_id = $1 AND id = $2', [userId, id]);
  return (result.rowCount ?? 0) > 0;
}

/** After deleting the default address, the newest remaining one becomes the default. */
export async function promoteNewestAddress(userId: string, d: Db = db): Promise<void> {
  await d.query(
    `UPDATE customer_addresses SET is_default = TRUE
     WHERE id = (SELECT id FROM customer_addresses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1)`,
    [userId],
  );
}