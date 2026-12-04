CREATE TABLE quotations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id            UUID NOT NULL,
  business_id           UUID NOT NULL,
  status                TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'accepted', 'rejected', 'withdrawn')),
  labour_kobo           BIGINT NOT NULL CHECK (labour_kobo >= 0),
  materials_kobo        BIGINT NOT NULL CHECK (materials_kobo >= 0),
  transport_kobo        BIGINT NOT NULL CHECK (transport_kobo >= 0),
  other_kobo            BIGINT NOT NULL CHECK (other_kobo >= 0),
  other_description     TEXT,
  total_kobo            BIGINT NOT NULL,
  duration_days         INTEGER NOT NULL CHECK (duration_days BETWEEN 1 AND 365),
  proposed_start_date   DATE NOT NULL,
  valid_until           DATE NOT NULL,
  notes                 TEXT,
  terms                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, business_id),
  -- the database refuses a total that is not the sum of its parts
  CONSTRAINT chk_quotation_total CHECK (
    total_kobo > 0 AND total_kobo = labour_kobo + materials_kobo + transport_kobo + other_kobo
  ),
  -- only a business that RECEIVED the request can quote it
  FOREIGN KEY (request_id, business_id) REFERENCES service_request_recipients (request_id, business_id) ON DELETE CASCADE
);
CREATE INDEX idx_quotations_business ON quotations (business_id, created_at DESC);