CREATE TABLE service_requests (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  service_id          INTEGER NOT NULL REFERENCES services (id),
  title               TEXT NOT NULL,
  description         TEXT NOT NULL,
  -- The chosen address is COPIED, so editing or deleting it later never changes an old request.
  address_id          UUID REFERENCES customer_addresses (id) ON DELETE SET NULL,
  state_id            INTEGER NOT NULL,
  lga_id              INTEGER NOT NULL,
  neighbourhood       TEXT NOT NULL,
  street_address      TEXT NOT NULL,
  landmark            TEXT,
  preferred_date      DATE,
  preferred_time      TEXT NOT NULL DEFAULT 'flexible' CHECK (preferred_time IN ('morning', 'afternoon', 'evening', 'flexible')),
  budget_min_kobo     BIGINT CHECK (budget_min_kobo IS NULL OR budget_min_kobo >= 0),
  budget_max_kobo     BIGINT CHECK (budget_max_kobo IS NULL OR budget_max_kobo >= 0),
  budget_flexible     BOOLEAN NOT NULL DEFAULT FALSE,
  is_emergency        BOOLEAN NOT NULL DEFAULT FALSE,
  target_business_id  UUID REFERENCES businesses (id) ON DELETE SET NULL,
  status              TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'booked', 'cancelled')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (lga_id, state_id) REFERENCES lgas (id, state_id),
  CHECK (budget_min_kobo IS NULL OR budget_max_kobo IS NULL OR budget_min_kobo <= budget_max_kobo)
);
CREATE INDEX idx_service_requests_customer ON service_requests (customer_id, created_at DESC);

CREATE TABLE service_request_media (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id         UUID NOT NULL REFERENCES service_requests (id) ON DELETE CASCADE,
  kind               TEXT NOT NULL CHECK (kind IN ('image', 'video')),
  mime_type          TEXT NOT NULL,
  size_bytes         INTEGER NOT NULL,
  -- private storage reference, never a public URL
  storage_public_id  TEXT NOT NULL,
  storage_format     TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_request_media_request ON service_request_media (request_id);

-- Which businesses were sent which request
CREATE TABLE service_request_recipients (
  request_id      UUID NOT NULL REFERENCES service_requests (id) ON DELETE CASCADE,
  business_id     UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'declined', 'quoted')),
  decline_reason  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (request_id, business_id)
);
CREATE INDEX idx_recipients_business ON service_request_recipients (business_id, created_at DESC);