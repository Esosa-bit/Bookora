-- Bookora catalogue update: barbers are not part of the selected service offering.
-- Preserve historical category/service rows for existing records, but hide them from all new selection.
UPDATE service_categories
SET is_active = FALSE
WHERE slug = 'barbers';

UPDATE services s
SET is_active = FALSE
FROM service_categories c
WHERE s.category_id = c.id
  AND c.slug = 'barbers';

UPDATE business_services bs
SET is_active = FALSE
FROM services s
JOIN service_categories c ON c.id = s.category_id
WHERE bs.service_id = s.id
  AND c.slug = 'barbers';

-- Reassert the seven approved Bookora categories as the active public catalogue.
UPDATE service_categories
SET is_active = TRUE
WHERE slug = ANY(ARRAY[
  'nail-techs', 'lash-artists', 'hair-stylists', 'braiders',
  'makeup-artists', 'wig-specialists', 'spa-wellness'
]::text[]);
