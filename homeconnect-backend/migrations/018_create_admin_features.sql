CREATE TABLE subscription_plans (
  id              SERIAL PRIMARY KEY,
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  price_kobo      BIGINT NOT NULL CHECK (price_kobo >= 0), -- per month
  featured_slots  INTEGER NOT NULL DEFAULT 0 CHECK (featured_slots >= 0),
  description     TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order      INTEGER NOT NULL DEFAULT 0
);
-- Example starting values. An admin edits them from the app.
INSERT INTO subscription_plans (code, name, price_kobo, featured_slots, description, sort_order) VALUES
  ('basic', 'Basic', 0, 0, 'Free listing with all core features.', 1),
  ('professional', 'Professional', 500000, 1, 'One featured (sponsored) listing at a time.', 2),
  ('premium', 'Premium', 1000000, 3, 'Up to three featured (sponsored) listings at a time.', 3);

CREATE TABLE business_subscriptions (
  business_id  UUID PRIMARY KEY REFERENCES businesses (id) ON DELETE CASCADE,
  plan_id      INTEGER NOT NULL REFERENCES subscription_plans (id),
  assigned_by  UUID REFERENCES users (id),
  started_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_on      DATE
);

CREATE TABLE featured_listings (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  starts_on    DATE NOT NULL,
  ends_on      DATE NOT NULL,
  note         TEXT,
  created_by   UUID REFERENCES users (id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_on >= starts_on)
);
CREATE INDEX idx_featured_window ON featured_listings (starts_on, ends_on);

CREATE TABLE support_tickets (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID REFERENCES users (id) ON DELETE SET NULL, -- null for a visitor using the contact form
  contact_name   TEXT NOT NULL,
  contact_email  CITEXT NOT NULL,
  subject        TEXT NOT NULL,
  category       TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('account', 'booking', 'payment', 'business', 'other')),
  status         TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  source         TEXT NOT NULL DEFAULT 'help' CHECK (source IN ('help', 'contact_form')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_tickets_user ON support_tickets (user_id, created_at DESC);
CREATE INDEX idx_tickets_status ON support_tickets (status, created_at DESC);

CREATE TABLE ticket_messages (
  id           BIGSERIAL PRIMARY KEY,
  ticket_id    UUID NOT NULL REFERENCES support_tickets (id) ON DELETE CASCADE,
  author_id    UUID REFERENCES users (id) ON DELETE SET NULL,
  author_role  TEXT NOT NULL CHECK (author_role IN ('user', 'admin', 'guest')),
  body         TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ticket_messages_ticket ON ticket_messages (ticket_id, id);

CREATE TABLE faqs (
  id            SERIAL PRIMARY KEY,
  question      TEXT NOT NULL,
  answer        TEXT NOT NULL,
  category      TEXT NOT NULL DEFAULT 'General',
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_published  BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO faqs (question, answer, category, sort_order) VALUES
  ('How do I find a professional?', 'Use "Find professionals", choose the service and your location, and add a budget if you like. Results show businesses that cover your area, with their prices and ratings.', 'Customers', 1),
  ('Is the price I see final?', 'No. Prices on profiles are estimates. A confirmed price comes from a quotation that you accept.', 'Customers', 2),
  ('How do I pay?', 'After you accept a quotation you can pay online through Paystack, either in full or as a deposit first and the balance later. HomeConnect does not hold your money in escrow.', 'Customers', 3),
  ('What if something goes wrong with a job?', 'Open a dispute from your booking. You can add messages and photos, and our team will review it and record a decision. Refunds are never automatic.', 'Customers', 4),
  ('How do I join as a provider?', 'Register as a service provider, complete your profile, list your services and the areas you cover, and submit your documents for verification.', 'Providers', 5),
  ('How does verification work?', 'You upload an ID and, for companies, your registration documents. Our team reviews them. Badges are only awarded after checks are done.', 'Providers', 6),
  ('What does HomeConnect charge?', 'Listing is free. A commission is taken from each completed payment. The current rate is shown on your Earnings page.', 'Providers', 7),
  ('Which areas do you cover?', 'All 36 states and the Federal Capital Territory. Each business chooses the areas it serves.', 'General', 8);

CREATE TABLE announcements (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title            TEXT NOT NULL,
  body             TEXT NOT NULL,
  audience         TEXT NOT NULL CHECK (audience IN ('all', 'customers', 'businesses')),
  created_by       UUID REFERENCES users (id),
  recipient_count  INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE platform_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_by  UUID REFERENCES users (id),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO platform_settings (key, value) VALUES
  ('site_name', 'HomeConnect'),
  ('support_email', 'support@homeconnect.example'),
  ('support_phone', ''),
  ('office_address', '');