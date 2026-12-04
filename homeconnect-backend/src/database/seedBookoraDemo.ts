import { Pool } from 'pg';
import bcrypt from 'bcrypt';
import { env } from '../config/env';

const DEMO_PASSWORD = 'BookoraDemo2026!';
const photo = (id: string, width = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=82`;

const demoBusinesses = [
  { slug: 'nails-by-ada', name: 'Nails by Ada', owner: 'Ada Okafor', email: 'ada@nails.bookora.demo', phone: '08030000001', category: 'nail-techs', services: [['Acrylic Nail Extensions', 2800000, 120], ['Gel Manicure', 1500000, 60], ['Nail Art', 800000, 45]], state: 'Lagos', lga: 'Ikeja', area: 'Allen Avenue', address: '12 Allen Avenue, Ikeja', years: 5, logo: 'photo-1604654894610-df63bc536371', gallery: ['photo-1604654894610-df63bc536371','photo-1610992015732-2449b76344bc','photo-1632345031435-8727f6897d53'] },
  { slug: 'the-nail-room', name: 'The Nail Room Lagos', owner: 'Mariam Bello', email: 'mariam@nailroom.bookora.demo', phone: '08030000002', category: 'nail-techs', services: [['Gel-X Extensions', 2500000, 100], ['Pedicure', 1200000, 50]], state: 'Lagos', lga: 'Eti-Osa', area: 'Lekki Phase 1', address: '8 Admiralty Way, Lekki', years: 4, logo: 'photo-1610992015732-2449b76344bc', gallery: ['photo-1610992015732-2449b76344bc','photo-1632345031435-8727f6897d53'] },
  { slug: 'polished-studio', name: 'Polished Studio', owner: 'Chika Eze', email: 'chika@polished.bookora.demo', phone: '08030000003', category: 'nail-techs', services: [['Classic Manicure', 900000, 45], ['Acrylic Nail Extensions', 3200000, 130]], state: 'Rivers', lga: 'Port Harcourt', area: 'GRA Phase 2', address: '24 Tombia Street, Port Harcourt', years: 6, logo: 'photo-1632345031435-8727f6897d53', gallery: ['photo-1632345031435-8727f6897d53','photo-1604654894610-df63bc536371'] },
  { slug: 'lash-by-tomi', name: 'Lash by Tomi', owner: 'Tomi Adebayo', email: 'tomi@lashbytomi.bookora.demo', phone: '08030000004', category: 'lash-artists', services: [['Classic Lash Extensions', 1800000, 90], ['Hybrid Lash Extensions', 2500000, 110], ['Lash Refill', 1000000, 50]], state: 'Lagos', lga: 'Ikeja', area: 'Opebi', address: '5 Opebi Road, Ikeja', years: 4, logo: 'photo-1583001931096-959e9a1a6223', gallery: ['photo-1583001931096-959e9a1a6223','photo-1512496015851-a90fb38ba796'] },
  { slug: 'flutter-lash-bar', name: 'Flutter Lash Bar', owner: 'Precious James', email: 'precious@flutterlash.bookora.demo', phone: '08030000005', category: 'lash-artists', services: [['Volume Lash Extensions', 3000000, 120], ['Lash Lift', 1600000, 60]], state: 'Rivers', lga: 'Port Harcourt', area: 'Peter Odili Road', address: '17 Peter Odili Road, Port Harcourt', years: 3, logo: 'photo-1512496015851-a90fb38ba796', gallery: ['photo-1583001931096-959e9a1a6223','photo-1512496015851-a90fb38ba796'] },
  { slug: 'hair-by-zara', name: 'Hair by Zara', owner: 'Zara Yusuf', email: 'zara@hairbyzara.bookora.demo', phone: '08030000006', category: 'hair-stylists', services: [['Wig Installation', 2500000, 90], ['Silk Press', 1800000, 90], ['Hair Treatment', 1200000, 45]], state: 'Lagos', lga: 'Surulere', area: 'Bode Thomas', address: '11 Bode Thomas Street, Surulere', years: 7, logo: 'photo-1560869713-7d0a29430803', gallery: ['photo-1560869713-7d0a29430803','photo-1522337360788-8b13dee7a37e'] },
  { slug: 'tresses-and-co', name: 'Tresses & Co.', owner: 'Efe Omoregie', email: 'efe@tresses.bookora.demo', phone: '08030000007', category: 'hair-stylists', services: [['Wash and Blow Dry', 1000000, 45], ['Wig Revamp', 2000000, 90]], state: 'Edo', lga: 'Oredo', area: 'GRA', address: '6 Ihama Road, Benin City', years: 5, logo: 'photo-1522337360788-8b13dee7a37e', gallery: ['photo-1522337360788-8b13dee7a37e','photo-1560869713-7d0a29430803'] },
  { slug: 'braids-by-ife', name: 'Braids by Ife', owner: 'Ifeoma Nwosu', email: 'ifeoma@braidsbyife.bookora.demo', phone: '08030000008', category: 'braiders', services: [['Knotless Braids', 3500000, 240], ['Boho Braids', 4500000, 300], ['Cornrows', 1200000, 90]], state: 'Lagos', lga: 'Eti-Osa', area: 'Ajah', address: '3 Ado Road, Ajah', years: 8, logo: 'photo-1535632066927-ab7c9ab60908', gallery: ['photo-1535632066927-ab7c9ab60908','photo-1522337360788-8b13dee7a37e'] },
  { slug: 'crown-and-coils', name: 'Crown & Coils', owner: 'Amaka Obi', email: 'amaka@crowncoils.bookora.demo', phone: '08030000009', category: 'braiders', services: [['Passion Twists', 2800000, 210], ['Loc Retwist', 1500000, 120]], state: 'Rivers', lga: 'Port Harcourt', area: 'Old GRA', address: '9 King Perekule Street, Port Harcourt', years: 6, logo: 'photo-1522337360788-8b13dee7a37e', gallery: ['photo-1535632066927-ab7c9ab60908','photo-1560869713-7d0a29430803'] },
  { slug: 'face-by-nene', name: 'Face by Nene', owner: 'Nene Okon', email: 'nene@facebynene.bookora.demo', phone: '08030000010', category: 'makeup-artists', services: [['Soft Glam Makeup', 2500000, 90], ['Full Glam Makeup', 4000000, 120], ['Bridal Makeup', 8500000, 180]], state: 'Lagos', lga: 'Ikeja', area: 'Alausa', address: '21 Obafemi Awolowo Way, Ikeja', years: 7, logo: 'photo-1487412947147-5cebf100ffc2', gallery: ['photo-1487412947147-5cebf100ffc2','photo-1524250502761-1ac6f2e30d43'] },
  { slug: 'glam-by-ella', name: 'Glam by Ella', owner: 'Ella George', email: 'ella@glambyella.bookora.demo', phone: '08030000011', category: 'makeup-artists', services: [['Full Glam Makeup', 3500000, 120], ['Makeup for Photoshoot', 3000000, 100]], state: 'Rivers', lga: 'Port Harcourt', area: 'GRA Phase 3', address: '15 Evo Road, Port Harcourt', years: 5, logo: 'photo-1524250502761-1ac6f2e30d43', gallery: ['photo-1487412947147-5cebf100ffc2','photo-1524250502761-1ac6f2e30d43'] },
  { slug: 'wig-culture-ng', name: 'Wig Culture NG', owner: 'Favour Iro', email: 'favour@wigculture.bookora.demo', phone: '08030000014', category: 'wig-specialists', services: [['Wig Customization', 3000000, 120], ['Wig Installation', 2000000, 90], ['Wig Washing', 1200000, 60]], state: 'Lagos', lga: 'Eti-Osa', area: 'Victoria Island', address: '7 Adeola Odeku Street, Victoria Island', years: 6, logo: 'photo-1522337360788-8b13dee7a37e', gallery: ['photo-1522337360788-8b13dee7a37e','photo-1560869713-7d0a29430803'] },
  { slug: 'skin-and-serenity', name: 'Skin & Serenity', owner: 'Lola Akin', email: 'lola@skinserenity.bookora.demo', phone: '08030000015', category: 'spa-wellness', services: [['Classic Facial', 2200000, 60], ['Deep Cleansing Facial', 3500000, 90], ['Relaxation Massage', 4000000, 90], ['Foot Massage', 1800000, 45]], state: 'Lagos', lga: 'Eti-Osa', area: 'Lekki Phase 1', address: '14 Fola Osibo Road, Lekki', years: 8, logo: 'photo-1540555700478-4be289fbecef', gallery: ['photo-1540555700478-4be289fbecef','photo-1519823551278-64ac92734fb1'] },
];

async function main() {
  const pool = new Pool({ connectionString: env.DATABASE_URL_DIRECT ?? env.DATABASE_URL, max: 1 });
  const client = await pool.connect();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, env.BCRYPT_ROUNDS);
  try {
    await client.query('BEGIN');
    const categoryRows = await client.query<{ id: number; slug: string }>('SELECT id, slug FROM service_categories WHERE is_active');
    const categoryIds = new Map(categoryRows.rows.map((row) => [row.slug, row.id]));

    for (const item of demoBusinesses) {
      const categoryId = categoryIds.get(item.category);
      if (!categoryId) throw new Error(`Missing category ${item.category}; run migrations first.`);
      const state = await client.query<{ id: number }>('SELECT id FROM states WHERE name = $1', [item.state]);
      if (!state.rows[0]) throw new Error(`Missing state ${item.state}; run seed:locations first.`);
      const lga = await client.query<{ id: number }>('SELECT id FROM lgas WHERE state_id = $1 AND lower(name) = lower($2)', [state.rows[0].id, item.lga]);
      if (!lga.rows[0]) throw new Error(`Missing LGA ${item.lga}, ${item.state}; check location seed data.`);

      const user = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, full_name, phone, role, email_verified_at)
         VALUES ($1, $2, $3, $4, 'business', NOW())
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name, phone = EXCLUDED.phone, status = 'active'
         RETURNING id`, [item.email, passwordHash, item.owner, item.phone]);
      const userId = user.rows[0]!.id;
      const business = await client.query<{ id: string }>(
        `INSERT INTO businesses (user_id, business_name, business_type, description, years_experience, contact_phone, contact_email,
          logo_url, gallery_urls, instagram_handle, state_id, lga_id, neighbourhood, address, verification_status, rating_avg, rating_count, completed_jobs)
         VALUES ($1, $2, 'individual', $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, 'verified', 4.8, 12, 28)
         ON CONFLICT (user_id) DO UPDATE SET business_name = EXCLUDED.business_name, description = EXCLUDED.description,
          logo_url = EXCLUDED.logo_url, gallery_urls = EXCLUDED.gallery_urls, state_id = EXCLUDED.state_id, lga_id = EXCLUDED.lga_id,
          neighbourhood = EXCLUDED.neighbourhood, address = EXCLUDED.address, verification_status = 'verified'
         RETURNING id`, [userId, item.name, `${item.name} is an independent beauty business serving clients in ${item.area}. Browse the portfolio, explore services and request an appointment through Bookora.`, item.years, item.phone, item.email,
          photo(item.logo), JSON.stringify(item.gallery.map((id) => photo(id))), `@${item.slug.replaceAll('-', '')}`, state.rows[0].id, lga.rows[0].id, item.area, item.address]);
      const businessId = business.rows[0]!.id;

      for (const [serviceName, priceKobo, duration] of item.services) {
        const service = await client.query<{ id: number }>('SELECT id FROM services WHERE category_id = $1 AND name = $2 AND is_active', [categoryId, serviceName]);
        if (!service.rows[0]) throw new Error(`Missing catalogue service ${serviceName} for ${item.category}; run migrations first.`);
        await client.query(
          `INSERT INTO business_services (business_id, service_id, pricing_type, price_min_kobo, price_max_kobo, duration_minutes, materials_included, is_active)
           VALUES ($1, $2, 'fixed', $3, $3, $4, FALSE, TRUE)
           ON CONFLICT (business_id, service_id) DO UPDATE SET price_min_kobo = EXCLUDED.price_min_kobo,
             price_max_kobo = EXCLUDED.price_max_kobo, duration_minutes = EXCLUDED.duration_minutes, is_active = TRUE`,
          [businessId, service.rows[0].id, priceKobo, duration]);
      }
      for (let day = 0; day < 7; day++) {
        const open = day !== 0;
        await client.query(
          `INSERT INTO business_hours (business_id, weekday, is_open, open_time, close_time)
           VALUES ($1, $2, $3, CASE WHEN $3 THEN '09:00'::time ELSE NULL END, CASE WHEN $3 THEN '18:00'::time ELSE NULL END)
           ON CONFLICT (business_id, weekday) DO UPDATE SET is_open = EXCLUDED.is_open, open_time = EXCLUDED.open_time, close_time = EXCLUDED.close_time`,
          [businessId, day, open]);
      }
    }

    const customers = [
      ['Amara Nwankwo', 'amara.customer@bookora.demo', '08031110001'],
      ['Tobi Williams', 'tobi.customer@bookora.demo', '08031110002'],
      ['Zainab Musa', 'zainab.customer@bookora.demo', '08031110003'],
    ];
    for (const [name, email, phone] of customers) {
      await client.query(
        `INSERT INTO users (email, password_hash, full_name, phone, role, email_verified_at)
         VALUES ($1, $2, $3, $4, 'customer', NOW())
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name, phone = EXCLUDED.phone, status = 'active'`,
        [email, passwordHash, name, phone]);
    }

    // Add three stable sample requests/bookings so customer and business booking
    // screens have records to demonstrate. These use the existing request -> quote -> booking flow.
    const sampleBookings = [
      { id: 'b0000000-0000-4000-8000-000000000001', request: 'a0000000-0000-4000-8000-000000000001', quote: 'c0000000-0000-4000-8000-000000000001', customer: 'amara.customer@bookora.demo', business: 'ada@nails.bookora.demo', service: 'Acrylic Nail Extensions', title: 'Acrylic nail appointment', status: 'confirmed', amount: 2800000, dateOffset: 3 },
      { id: 'b0000000-0000-4000-8000-000000000002', request: 'a0000000-0000-4000-8000-000000000002', quote: 'c0000000-0000-4000-8000-000000000002', customer: 'tobi.customer@bookora.demo', business: 'ella@glambyella.bookora.demo', service: 'Full Glam Makeup', title: 'Full glam makeup appointment', status: 'work_completed', amount: 1000000, dateOffset: -2 },
      { id: 'b0000000-0000-4000-8000-000000000003', request: 'a0000000-0000-4000-8000-000000000003', quote: 'c0000000-0000-4000-8000-000000000003', customer: 'zainab.customer@bookora.demo', business: 'tomi@lashbytomi.bookora.demo', service: 'Hybrid Lash Extensions', title: 'Hybrid lash appointment', status: 'quotation_accepted', amount: 2500000, dateOffset: 5 },
    ];
    for (const sample of sampleBookings) {
      const customer = await client.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [sample.customer]);
      const business = await client.query<{ id: string; user_id: string; state_id: number; lga_id: number; neighbourhood: string }>(
        `SELECT b.id, b.user_id, b.state_id, b.lga_id, b.neighbourhood FROM businesses b JOIN users u ON u.id = b.user_id WHERE u.email = $1`, [sample.business]);
      const service = await client.query<{ id: number }>(
        `SELECT s.id FROM services s JOIN service_categories c ON c.id = s.category_id WHERE s.name = $1 AND c.slug = $2`,
        [sample.service, sample.business.includes('nails') ? 'nail-techs' : sample.business.includes('glambyella') ? 'makeup-artists' : 'lash-artists']);
      if (!customer.rows[0] || !business.rows[0] || !service.rows[0]) continue;
      const customerId = customer.rows[0].id;
      const businessRow = business.rows[0];
      const scheduled = new Date(Date.now() + sample.dateOffset * 86400000).toISOString().slice(0, 10);
      await client.query(
        `INSERT INTO service_requests (id, customer_id, service_id, title, description, state_id, lga_id, neighbourhood, street_address, preferred_date, preferred_time, target_business_id, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'afternoon', $11, 'booked')
         ON CONFLICT (id) DO NOTHING`,
        [sample.request, customerId, service.rows[0].id, sample.title, 'Demo appointment request created for the Bookora platform preview.', businessRow.state_id, businessRow.lga_id, businessRow.neighbourhood, 'Demo customer address', scheduled, businessRow.id]);
      await client.query(
        `INSERT INTO service_request_recipients (request_id, business_id, status) VALUES ($1, $2, 'quoted') ON CONFLICT DO NOTHING`,
        [sample.request, businessRow.id]);
      await client.query(
        `INSERT INTO quotations (id, request_id, business_id, status, labour_kobo, materials_kobo, transport_kobo, other_kobo, total_kobo, duration_days, proposed_start_date, valid_until, notes)
         VALUES ($1, $2, $3, 'accepted', $4, 0, 0, 0, $4, 1, $5, $5::date + 7, 'Demo quote for Bookora preview') ON CONFLICT (id) DO NOTHING`,
        [sample.quote, sample.request, businessRow.id, sample.amount, scheduled]);
      await client.query(
        `INSERT INTO bookings (id, request_id, quotation_id, customer_id, business_id, status, agreed_total_kobo, quote_snapshot, scheduled_start)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9) ON CONFLICT (id) DO NOTHING`,
        [sample.id, sample.request, sample.quote, customerId, businessRow.id, sample.status, sample.amount,
          JSON.stringify({ labourKobo: sample.amount, materialsKobo: 0, transportKobo: 0, otherKobo: 0, totalKobo: sample.amount, demo: true }), scheduled]);
      await client.query(
        `INSERT INTO booking_status_history (booking_id, status, note) SELECT $1, $2, 'Sample Bookora demo booking' WHERE NOT EXISTS (SELECT 1 FROM booking_status_history WHERE booking_id = $1 AND note = 'Sample Bookora demo booking')`,
        [sample.id, sample.status]);
      if (sample.status === 'work_completed') {
        await client.query(
          `INSERT INTO reviews (booking_id, customer_id, business_id, rating, comment) VALUES ($1, $2, $3, 5, 'Friendly service and a great result. Easy to recommend!') ON CONFLICT (booking_id) DO NOTHING`,
          [sample.id, customerId, businessRow.id]);
      }
    }

    await client.query('COMMIT');
    console.log(`Bookora demo seed complete: ${demoBusinesses.length} businesses, ${demoBusinesses.reduce((n, b) => n + b.services.length, 0)} business services, 3 customers and 3 sample bookings.`);
    console.log(`Demo password for all seeded business/customer accounts: ${DEMO_PASSWORD}`);
    console.log('Business demo emails: ' + demoBusinesses.map((b) => b.email).join(', '));
    console.log('Customer demo emails: ' + customers.map((c) => c[1]).join(', '));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Bookora demo seed failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
