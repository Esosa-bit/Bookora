INSERT INTO service_categories (slug, name, description, icon, sort_order) VALUES
  ('plumbing', 'Plumbing', 'Leaks, pipes, toilets, water heaters and drains.', 'Wrench', 1),
  ('electrical', 'Electrical', 'Repairs, wiring, lighting and solar or inverter setups.', 'Zap', 2),
  ('painting', 'Painting', 'Interior, exterior and decorative painting.', 'PaintRoller', 3),
  ('carpentry', 'Carpentry', 'Doors, wardrobes, cabinets and custom woodwork.', 'Hammer', 4),
  ('cleaning', 'Cleaning', 'Home, office and post-construction cleaning.', 'Sparkles', 5),
  ('air-conditioning', 'Air Conditioning', 'AC installation, repair, servicing and gas refill.', 'Snowflake', 6),
  ('tiling', 'Tiling', 'Floor and wall tiling, repairs and regrouting.', 'LayoutGrid', 7),
  ('roofing', 'Roofing', 'New roofs, leak repairs and gutters.', 'Home', 8),
  ('pop-ceiling', 'POP and Ceiling', 'POP, PVC and decorative ceiling work.', 'Layers', 9),
  ('furniture-repair', 'Furniture Repairs', 'Upholstery, polishing and furniture repair.', 'Armchair', 10),
  ('pest-control', 'Pest Control', 'Fumigation and treatment for pests and termites.', 'Bug', 11),
  ('generator-repair', 'Generator Repairs', 'Generator servicing, repair and installation.', 'Cog', 12),
  ('welding', 'Welding', 'Gates, burglar-proofing, fences and railings.', 'Flame', 13),
  ('interior-decoration', 'Interior Decoration', 'Design, curtains, wall decor and room makeovers.', 'Palette', 14),
  ('moving', 'Moving and Relocation', 'Home and office moves and packing.', 'Truck', 15),
  ('other-maintenance', 'Other Home Maintenance', 'General handyman and other repairs.', 'Settings', 16)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO services (category_id, name)
SELECT c.id, v.name
FROM (VALUES
  ('plumbing', 'Leak repair'), ('plumbing', 'Pipe installation and replacement'), ('plumbing', 'Toilet and cistern repair'),
  ('plumbing', 'Water heater installation'), ('plumbing', 'Water tank and borehole plumbing'), ('plumbing', 'Drain unblocking'),
  ('electrical', 'Socket and switch repair'), ('electrical', 'Wiring and rewiring'), ('electrical', 'Distribution board repair'),
  ('electrical', 'Lighting installation'), ('electrical', 'Inverter and solar installation'), ('electrical', 'Electrical fault finding'),
  ('painting', 'Interior painting'), ('painting', 'Exterior painting'), ('painting', 'Textured and decorative painting'),
  ('painting', 'Gate and metalwork painting'),
  ('carpentry', 'Door installation and repair'), ('carpentry', 'Wardrobe and cabinet making'), ('carpentry', 'Wooden flooring'),
  ('carpentry', 'Custom furniture making'), ('carpentry', 'Window frame repair'),
  ('cleaning', 'Regular house cleaning'), ('cleaning', 'Deep cleaning'), ('cleaning', 'Post-construction cleaning'),
  ('cleaning', 'Office cleaning'), ('cleaning', 'Carpet and upholstery cleaning'),
  ('air-conditioning', 'AC installation'), ('air-conditioning', 'AC repair and servicing'), ('air-conditioning', 'AC gas refill'),
  ('air-conditioning', 'AC relocation'),
  ('tiling', 'Floor tiling'), ('tiling', 'Wall tiling'), ('tiling', 'Bathroom tiling'), ('tiling', 'Tile repair and regrouting'),
  ('roofing', 'New roof installation'), ('roofing', 'Roof leak repair'), ('roofing', 'Roof sheet replacement'),
  ('roofing', 'Gutter installation'),
  ('pop-ceiling', 'POP ceiling installation'), ('pop-ceiling', 'PVC ceiling installation'), ('pop-ceiling', 'Ceiling repair'),
  ('pop-ceiling', 'Decorative cornices and designs'),
  ('furniture-repair', 'Sofa repair and upholstery'), ('furniture-repair', 'Furniture polishing'),
  ('furniture-repair', 'Table and chair repair'),
  ('pest-control', 'General fumigation'), ('pest-control', 'Termite treatment'), ('pest-control', 'Rodent control'),
  ('pest-control', 'Bedbug treatment'),
  ('generator-repair', 'Generator servicing'), ('generator-repair', 'Generator repair'), ('generator-repair', 'Generator installation'),
  ('welding', 'Gate fabrication'), ('welding', 'Burglar-proof installation'), ('welding', 'Metal fence'),
  ('welding', 'Staircase and balcony railings'),
  ('interior-decoration', 'Interior design consultation'), ('interior-decoration', 'Curtains and blinds installation'),
  ('interior-decoration', 'Wall decor'), ('interior-decoration', 'Full room makeover'),
  ('moving', 'Home relocation'), ('moving', 'Office relocation'), ('moving', 'Packing services'),
  ('moving', 'Furniture assembly'),
  ('other-maintenance', 'General handyman'), ('other-maintenance', 'Home maintenance inspection'),
  ('other-maintenance', 'Other home repair')
) AS v(category_slug, name)
JOIN service_categories c ON c.slug = v.category_slug
ON CONFLICT (category_id, name) DO NOTHING;