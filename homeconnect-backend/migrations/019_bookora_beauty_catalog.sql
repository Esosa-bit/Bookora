-- Bookora: replace the home-maintenance catalogue with beauty and appointment services.
-- Existing rows are retained for historical bookings but hidden from the active catalogue.
UPDATE service_categories SET is_active = FALSE WHERE slug IN (
  'plumbing','electrical','painting','carpentry','cleaning','air-conditioning','tiling',
  'roofing','pop-ceiling','furniture-repair','pest-control',
  
  
  'generator-repair','welding',
  'interior-decoration','moving','other-maintenance'
);

INSERT INTO service_categories (slug, name, description, icon, sort_order, is_active) VALUES
  ('nail-techs', 'Nail Technicians', 'Manicures, pedicures, gel extensions, acrylics and creative nail art.', 'Sparkles', 1, TRUE),
  ('lash-artists', 'Lash Artists', 'Classic, hybrid, volume and other eyelash extension services.', 'Eye', 2, TRUE),
  ('hair-stylists', 'Hair Stylists', 'Hair styling, treatments, wig installation and hair care.', 'Scissors', 3, TRUE),
  ('braiders', 'Braiders', 'Knotless braids, cornrows, twists, locs and protective styles.', 'Waves', 4, TRUE),
  ('makeup-artists', 'Makeup Artists', 'Bridal, occasion, editorial and everyday makeup services.', 'Palette', 5, TRUE),
  ('wig-specialists', 'Wig Specialists', 'Wig installation, revamping, styling and customization.', 'Crown', 7, TRUE),
  ('spa-wellness', 'Spa & Wellness', 'Facials, massages, skincare and relaxation treatments.', 'Heart', 8, TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  is_active = TRUE;

INSERT INTO services (category_id, name, description)
SELECT c.id, v.name, v.description
FROM (VALUES
  ('nail-techs', 'Classic Manicure', 'Nail shaping, cuticle care and polish.'),
  ('nail-techs', 'Gel Manicure', 'Long-lasting gel polish manicure.'),
  ('nail-techs', 'Acrylic Nail Extensions', 'Custom acrylic extensions and finish.'),
  ('nail-techs', 'Gel-X Extensions', 'Lightweight soft gel nail extensions.'),
  ('nail-techs', 'Nail Art', 'Custom designs, charms and detailed nail art.'),
  ('nail-techs', 'Pedicure', 'Foot care, nail grooming and polish.'),
  ('lash-artists', 'Classic Lash Extensions', 'Natural one-extension-per-lash set.'),
  ('lash-artists', 'Hybrid Lash Extensions', 'A blend of classic and volume lashes.'),
  ('lash-artists', 'Volume Lash Extensions', 'Fuller, fluffy volume lash set.'),
  ('lash-artists', 'Lash Refill', 'Maintenance and refill for existing extensions.'),
  ('lash-artists', 'Lash Lift', 'Lifting and curling of natural lashes.'),
  ('hair-stylists', 'Wig Installation', 'Wig fitting, customization and styling.'),
  ('hair-stylists', 'Wig Revamp', 'Washing, treatment and restyling.'),
  ('hair-stylists', 'Silk Press', 'Smooth, straightened natural hair finish.'),
  ('hair-stylists', 'Wash and Blow Dry', 'Hair wash and professional blow dry.'),
  ('hair-stylists', 'Hair Treatment', 'Conditioning and restorative hair treatment.'),
  ('braiders', 'Knotless Braids', 'Protective knotless braid installation.'),
  ('braiders', 'Cornrows', 'Straight-back and creative cornrow styles.'),
  ('braiders', 'Boho Braids', 'Braids finished with curly or wavy pieces.'),
  ('braiders', 'Passion Twists', 'Protective passion twist installation.'),
  ('braiders', 'Loc Retwist', 'Loc maintenance and retwisting.'),
  ('makeup-artists', 'Soft Glam Makeup', 'Natural polished makeup for events.'),
  ('makeup-artists', 'Full Glam Makeup', 'Full coverage makeup and defined glam.'),
  ('makeup-artists', 'Bridal Makeup', 'Bridal makeup consultation and application.'),
  ('makeup-artists', 'Makeup for Photoshoot', 'Camera-ready editorial or photoshoot makeup.'),
  ('barbers', 'Haircut', 'Classic haircut and finishing.'),
  ('barbers', 'Fade Haircut', 'Skin, low, mid or high fade.'),
  ('barbers', 'Beard Trim', 'Beard shaping and grooming.'),
  ('barbers', 'Haircut and Beard', 'Combined haircut and beard grooming.'),
  ('wig-specialists', 'Wig Customization', 'Plucking, bleaching knots and styling.'),
  ('wig-specialists', 'Wig Installation', 'Secure wig installation and styling.'),
  ('wig-specialists', 'Wig Washing', 'Wig cleansing, conditioning and drying.'),
  ('spa-wellness', 'Classic Facial', 'Cleanse, exfoliation and hydration.'),
  ('spa-wellness', 'Deep Cleansing Facial', 'Deep cleanse and targeted skincare.'),
  ('spa-wellness', 'Relaxation Massage', 'Full-body relaxation massage.')
) AS v(category_slug, name, description)
JOIN service_categories c ON c.slug = v.category_slug
ON CONFLICT (category_id, name) DO UPDATE SET description = EXCLUDED.description, is_active = TRUE;

-- Keep platform-managed branding and help content in sync with the new product name.
UPDATE platform_settings SET value = 'Bookora' WHERE key = 'site_name';
UPDATE faqs
SET answer = REPLACE(answer, 'HomeConnect', 'Bookora')
WHERE answer ILIKE '%HomeConnect%';
