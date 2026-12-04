-- Bookora service scope: no barber category. Keep nail care and spa/self-care
-- services available for new bookings while preserving old records for history.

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

-- Keep the seven approved Bookora categories active. The Spa & Wellness tile
-- is presented to customers as "Facials & Massage" in the frontend.
UPDATE service_categories
SET is_active = TRUE
WHERE slug = ANY(ARRAY[
  'nail-techs', 'lash-artists', 'hair-stylists', 'braiders',
  'makeup-artists', 'wig-specialists', 'spa-wellness'
]::text[]);

UPDATE service_categories
SET name = 'Facials & Massage',
    description = 'Facials, skincare, full-body massage and relaxing foot massage.',
    icon = 'Heart',
    sort_order = 7
WHERE slug = 'spa-wellness';

-- Nail care services belong to Nail Technicians.
INSERT INTO services (category_id, name, description)
SELECT c.id, v.name, v.description
FROM (VALUES
  ('Classic Manicure', 'Nail shaping, cuticle care and polish.'),
  ('Gel Manicure', 'Long-lasting gel polish manicure.'),
  ('Pedicure', 'Foot soak, nail grooming, exfoliation and polish.'),
  ('Gel Pedicure', 'Pedicure finished with durable gel polish.'),
  ('Spa Pedicure', 'Extended foot-care treatment with exfoliation and massage.')
) AS v(name, description)
JOIN service_categories c ON c.slug = 'nail-techs'
ON CONFLICT (category_id, name) DO UPDATE
SET description = EXCLUDED.description, is_active = TRUE;

-- Facial and massage services belong to the self-care category.
INSERT INTO services (category_id, name, description)
SELECT c.id, v.name, v.description
FROM (VALUES
  ('Classic Facial', 'Cleanse, exfoliation and hydration.'),
  ('Deep Cleansing Facial', 'Deep cleanse and targeted skincare.'),
  ('Hydrating Facial', 'Moisture-focused facial treatment.'),
  ('Relaxation Massage', 'Full-body relaxation massage.'),
  ('Deep Tissue Massage', 'Focused massage for muscle tension.'),
  ('Foot Massage', 'Relaxing massage focused on the feet.'),
  ('Foot Spa', 'Soak, exfoliation and soothing foot care.')
) AS v(name, description)
JOIN service_categories c ON c.slug = 'spa-wellness'
ON CONFLICT (category_id, name) DO UPDATE
SET description = EXCLUDED.description, is_active = TRUE;

-- Re-enable existing nail and spa business listings for the services above;
-- do not create fake provider listings where a business has not selected them.
UPDATE services s
SET is_active = TRUE
FROM service_categories c
WHERE s.category_id = c.id
  AND c.slug IN ('nail-techs', 'spa-wellness');
