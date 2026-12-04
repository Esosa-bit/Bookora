import { describe, expect, it } from 'vitest';
import { filterBookoraCategories } from './bookoraCatalog';

const category = (slug: string, name = slug) => ({
  id: 1,
  slug,
  name,
  description: null,
  icon: null,
  services: [{ id: 10, name: 'Example service' }],
});

describe('filterBookoraCategories', () => {
  it('only exposes the approved Bookora beauty and self-care categories', () => {
    const result = filterBookoraCategories([
      category('plumbing', 'Plumbing'),
      category('electrical', 'Electrical'),
      category('barbers', 'Barbers'),
      category('nail-techs', 'Nail Technicians'),
      category('makeup-artists', 'Makeup Artists'),
      category('lash-artists', 'Lash Artists'),
      category('spa-wellness', 'Spa & Wellness'),
    ]);

    expect(result.map((item) => item.slug)).toEqual([
      'nail-techs', 'lash-artists', 'makeup-artists', 'spa-wellness',
    ]);
    expect(result.find((item) => item.slug === 'lash-artists')?.name).toBe('Lash Technicians');
    expect(result.find((item) => item.slug === 'spa-wellness')?.name).toBe('Facials & Massage');
  });
});
