import type { CatalogCategory } from '@/types/catalog';

/** Public Bookora catalogue. Legacy home-maintenance categories must never be selectable. */
export const BOOKORA_CATEGORY_SLUGS = [
  'nail-techs',
  'lash-artists',
  'hair-stylists',
  'braiders',
  'makeup-artists',
  'wig-specialists',
  'spa-wellness',
] as const;

const allowedSlugs = new Set<string>(BOOKORA_CATEGORY_SLUGS);

export function filterBookoraCategories(categories: CatalogCategory[]): CatalogCategory[] {
  return categories
    .filter((category) => allowedSlugs.has(category.slug))
    .map((category) => ({
      ...category,
      services: category.services ?? [],
      name: category.slug === 'lash-artists'
        ? 'Lash Technicians'
        : category.slug === 'spa-wellness'
          ? 'Facials & Massage'
          : category.name,
    }))
    .sort((a, b) => BOOKORA_CATEGORY_SLUGS.indexOf(a.slug as (typeof BOOKORA_CATEGORY_SLUGS)[number]) - BOOKORA_CATEGORY_SLUGS.indexOf(b.slug as (typeof BOOKORA_CATEGORY_SLUGS)[number]));
}
