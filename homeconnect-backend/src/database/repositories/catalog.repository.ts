import { db, type Db } from '../pool';

export interface CatalogCategory {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  services: { id: number; name: string }[];
}

/** Public catalogue is allow-listed as a second line of defence, even before migrations are applied. */
export const BOOKORA_CATEGORY_SLUGS = [
  'nail-techs', 'lash-artists', 'hair-stylists', 'braiders',
  'makeup-artists', 'wig-specialists', 'spa-wellness',
] as const;

export async function listCatalog(d: Db = db): Promise<CatalogCategory[]> {
  const result = await d.query<CatalogCategory>(
    `SELECT c.id, c.slug, c.name, c.description, c.icon,
            COALESCE(
              (SELECT json_agg(json_build_object('id', s.id, 'name', s.name) ORDER BY s.name)
               FROM services s WHERE s.category_id = c.id AND s.is_active),
              '[]'::json
            ) AS services
     FROM service_categories c
     WHERE c.is_active AND c.slug = ANY($1::text[])
     ORDER BY c.sort_order, c.name`,
    [BOOKORA_CATEGORY_SLUGS],
  );
  return result.rows;
}

export async function findActiveService(id: number, d: Db = db): Promise<{ id: number } | null> {
  const result = await d.query<{ id: number }>(
    `SELECT s.id FROM services s
     JOIN service_categories c ON c.id = s.category_id
     WHERE s.id = $1 AND s.is_active AND c.is_active AND c.slug = ANY($2::text[])`,
    [id, BOOKORA_CATEGORY_SLUGS],
  );
  return result.rows[0] ?? null;
}