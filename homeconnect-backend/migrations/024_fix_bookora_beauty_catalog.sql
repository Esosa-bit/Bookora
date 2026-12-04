-- Bookora: Fix beauty service categories

-- 1. Ensure Hair Stylists category exists
INSERT INTO service_categories
(slug, name, description, icon, sort_order, is_active)
VALUES
(
  'hair-stylists',
  'Hair Stylists',
  'Hair styling, treatments, wig installation and hair care.',
  'Scissors',
  3,
  TRUE
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_active = TRUE;

-- 2. Add Barbers category
INSERT INTO service_categories
(slug, name, description, icon, sort_order, is_active)
VALUES
(
  'barbers',
  'Barbers',
  'Haircuts, fades, beard grooming and styling.',
  'Scissors',
  6,
  TRUE
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_active = TRUE;

-- 3. Move existing wig services to Hair Stylists
UPDATE services s
SET category_id = hair.id
FROM service_categories wig,
     service_categories hair
WHERE wig.slug = 'wig-specialists'
  AND hair.slug = 'hair-stylists'
  AND s.category_id = wig.id
  AND NOT EXISTS (
    SELECT 1
    FROM services existing
    WHERE existing.category_id = hair.id
      AND existing.name = s.name
  );

-- 4. Deactivate old Wig Specialists category
UPDATE service_categories
SET is_active = FALSE
WHERE slug = 'wig-specialists';

-- 5. Add barber services
INSERT INTO services (category_id, name, description)
SELECT c.id, v.name, v.description
FROM (
  VALUES
    ('barbers', 'Haircut', 'Classic haircut and finishing.'),
    ('barbers', 'Fade Haircut', 'Skin, low, mid or high fade.'),
    ('barbers', 'Beard Trim', 'Beard shaping and grooming.'),
    ('barbers', 'Haircut and Beard', 'Combined haircut and beard grooming.')
) AS v(category_slug, name, description)
JOIN service_categories c
  ON c.slug = v.category_slug
ON CONFLICT (category_id, name)
DO UPDATE SET
  description = EXCLUDED.description,
  is_active = TRUE;

-- 6. Ensure wig services are available under Hair Stylists
INSERT INTO services (category_id, name, description)
SELECT c.id, v.name, v.description
FROM (
  VALUES
    ('hair-stylists', 'Wig Customization',
     'Plucking, bleaching knots and styling.'),
    ('hair-stylists', 'Wig Installation',
     'Secure wig installation and styling.'),
    ('hair-stylists', 'Wig Washing',
     'Wig cleansing, conditioning and drying.')
) AS v(category_slug, name, description)
JOIN service_categories c
  ON c.slug = v.category_slug
ON CONFLICT (category_id, name)
DO UPDATE SET
  description = EXCLUDED.description,
  is_active = TRUE;

-- 7. Update platform branding
UPDATE platform_settings
SET value = 'Bookora'
WHERE key = 'site_name';

UPDATE faqs
SET answer = REPLACE(answer, 'HomeConnect', 'Bookora')
WHERE answer ILIKE '%HomeConnect%';