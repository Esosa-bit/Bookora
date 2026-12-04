import { db, type Db } from '../pool';

export interface AdminCategory {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  services: { id: number; name: string; description: string | null; isActive: boolean }[];
}

export interface FaqRow {
  id: number;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  isPublished: boolean;
}

// ---------- Categories and services ----------

export async function listCatalogForAdmin(d: Db = db): Promise<AdminCategory[]> {
  const result = await d.query<AdminCategory>(
    `SELECT c.id, c.slug, c.name, c.description, c.icon, c.sort_order AS "sortOrder", c.is_active AS "isActive",
            COALESCE((SELECT json_agg(json_build_object('id', s.id, 'name', s.name, 'description', s.description, 'isActive', s.is_active) ORDER BY s.name)
                      FROM services s WHERE s.category_id = c.id), '[]'::json) AS services
     FROM service_categories c ORDER BY c.sort_order, c.name`,
  );
  return result.rows;
}

export async function insertCategory(c: { name: string; slug: string; description: string; icon: string; sortOrder: number; isActive: boolean }, d: Db = db): Promise<number> {
  const result = await d.query<{ id: number }>(
    `INSERT INTO service_categories (name, slug, description, icon, sort_order, is_active) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [c.name, c.slug, c.description || null, c.icon || null, c.sortOrder, c.isActive],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Category insert returned no row');
  return row.id;
}

export async function updateCategory(id: number, c: { name: string; slug: string; description: string; icon: string; sortOrder: number; isActive: boolean }, d: Db = db): Promise<boolean> {
  const result = await d.query(
    `UPDATE service_categories SET name = $2, slug = $3, description = $4, icon = $5, sort_order = $6, is_active = $7 WHERE id = $1`,
    [id, c.name, c.slug, c.description || null, c.icon || null, c.sortOrder, c.isActive],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function insertService(s: { categoryId: number; name: string; description: string; isActive: boolean }, d: Db = db): Promise<number> {
  const result = await d.query<{ id: number }>(
    'INSERT INTO services (category_id, name, description, is_active) VALUES ($1, $2, $3, $4) RETURNING id',
    [s.categoryId, s.name, s.description || null, s.isActive],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Service insert returned no row');
  return row.id;
}

export async function updateService(id: number, s: { name: string; description: string; isActive: boolean }, d: Db = db): Promise<boolean> {
  const result = await d.query('UPDATE services SET name = $2, description = $3, is_active = $4 WHERE id = $1', [id, s.name, s.description || null, s.isActive]);
  return (result.rowCount ?? 0) > 0;
}

// ---------- Locations ----------

export async function listStatesForAdmin(d: Db = db) {
  const result = await d.query<{ id: number; code: string; name: string; isActive: boolean; lgaCount: number; businessCount: number }>(
    `SELECT s.id, s.code, s.name, s.is_active AS "isActive",
            (SELECT COUNT(*)::int FROM lgas l WHERE l.state_id = s.id) AS "lgaCount",
            (SELECT COUNT(*)::int FROM businesses b WHERE b.state_id = s.id) AS "businessCount"
     FROM states s ORDER BY s.name`,
  );
  return result.rows;
}

export async function listLgasForAdmin(stateId: number, d: Db = db) {
  const result = await d.query<{ id: number; name: string; isActive: boolean; neighbourhoodCount: number }>(
    `SELECT l.id, l.name, l.is_active AS "isActive",
            (SELECT COUNT(*)::int FROM neighbourhoods n WHERE n.lga_id = l.id) AS "neighbourhoodCount"
     FROM lgas l WHERE l.state_id = $1 ORDER BY l.name`,
    [stateId],
  );
  return result.rows;
}

export async function setStateActive(id: number, isActive: boolean, d: Db = db): Promise<boolean> {
  const result = await d.query('UPDATE states SET is_active = $2 WHERE id = $1', [id, isActive]);
  return (result.rowCount ?? 0) > 0;
}

export async function setLgaActive(id: number, isActive: boolean, d: Db = db): Promise<boolean> {
  const result = await d.query('UPDATE lgas SET is_active = $2 WHERE id = $1', [id, isActive]);
  return (result.rowCount ?? 0) > 0;
}

export async function insertNeighbourhood(lgaId: number, name: string, d: Db = db): Promise<void> {
  await d.query('INSERT INTO neighbourhoods (lga_id, name) VALUES ($1, $2)', [lgaId, name]);
}

export async function deleteNeighbourhood(id: number, d: Db = db): Promise<boolean> {
  const result = await d.query('DELETE FROM neighbourhoods WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

// ---------- FAQs ----------

const FAQ_COLUMNS = `id, question, answer, category, sort_order AS "sortOrder", is_published AS "isPublished"`;

export async function listFaqs(publishedOnly: boolean, d: Db = db): Promise<FaqRow[]> {
  const result = await d.query<FaqRow>(
    `SELECT ${FAQ_COLUMNS} FROM faqs WHERE (NOT $1::boolean OR is_published) ORDER BY sort_order, id`,
    [publishedOnly],
  );
  return result.rows;
}

export async function insertFaq(f: Omit<FaqRow, 'id'>, d: Db = db): Promise<number> {
  const result = await d.query<{ id: number }>(
    'INSERT INTO faqs (question, answer, category, sort_order, is_published) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [f.question, f.answer, f.category, f.sortOrder, f.isPublished],
  );
  const row = result.rows[0];
  if (!row) throw new Error('FAQ insert returned no row');
  return row.id;
}

export async function updateFaq(id: number, f: Omit<FaqRow, 'id'>, d: Db = db): Promise<boolean> {
  const result = await d.query(
    'UPDATE faqs SET question = $2, answer = $3, category = $4, sort_order = $5, is_published = $6 WHERE id = $1',
    [id, f.question, f.answer, f.category, f.sortOrder, f.isPublished],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function deleteFaq(id: number, d: Db = db): Promise<boolean> {
  const result = await d.query('DELETE FROM faqs WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

// ---------- Settings ----------

export async function getSettings(d: Db = db): Promise<Record<string, string>> {
  const result = await d.query<{ key: string; value: string }>('SELECT key, value FROM platform_settings');
  return Object.fromEntries(result.rows.map((row) => [row.key, row.value]));
}

export async function upsertSetting(key: string, value: string, adminId: string, d: Db = db): Promise<void> {
  await d.query(
    `INSERT INTO platform_settings (key, value, updated_by) VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
    [key, value, adminId],
  );
}

// ---------- Announcements ----------

export async function listAnnouncements(d: Db = db) {
  const result = await d.query<{ id: string; title: string; body: string; audience: string; recipientCount: number; createdAt: Date }>(
    `SELECT id, title, body, audience, recipient_count AS "recipientCount", created_at AS "createdAt"
     FROM announcements ORDER BY created_at DESC LIMIT 50`,
  );
  return result.rows;
}

/** One notification per active user in the audience, in a single statement. Returns who got it. */
export async function broadcast(
  a: { title: string; body: string; roles: string[] },
  d: Db = db,
): Promise<{ id: string; userId: string; createdAt: Date }[]> {
  const result = await d.query<{ id: string; userId: string; createdAt: Date }>(
    `INSERT INTO notifications (user_id, type, title, body, link)
     SELECT u.id, 'announcement', $1, $2, NULL FROM users u WHERE u.status = 'active' AND u.role = ANY($3::text[])
     RETURNING id, user_id AS "userId", created_at AS "createdAt"`,
    [a.title, a.body, a.roles],
  );
  return result.rows;
}

export async function insertAnnouncement(
  a: { title: string; body: string; audience: string; createdBy: string; recipientCount: number },
  d: Db = db,
): Promise<void> {
  await d.query('INSERT INTO announcements (title, body, audience, created_by, recipient_count) VALUES ($1, $2, $3, $4, $5)', [
    a.title,
    a.body,
    a.audience,
    a.createdBy,
    a.recipientCount,
  ]);
}