CREATE TABLE businesses (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  business_name        TEXT NOT NULL,
  business_type        TEXT NOT NULL CHECK (business_type IN ('individual', 'registered_company')),
  description          TEXT,
  years_experience     INTEGER NOT NULL DEFAULT 0 CHECK (years_experience BETWEEN 0 AND 70),
  contact_phone        TEXT NOT NULL,
  contact_email        CITEXT,
  logo_url             TEXT,
  logo_public_id       TEXT,
  state_id             INTEGER NOT NULL,
  lga_id               INTEGER NOT NULL,
  neighbourhood        TEXT NOT NULL,
  address              TEXT NOT NULL,
  coverage_scope       TEXT NOT NULL DEFAULT 'local'
                       CHECK (coverage_scope IN ('local', 'multiple_lgas', 'entire_state', 'multiple_states')),
  call_out_fee_kobo    BIGINT CHECK (call_out_fee_kobo IS NULL OR call_out_fee_kobo >= 0),
  transport_fee_kobo   BIGINT CHECK (transport_fee_kobo IS NULL OR transport_fee_kobo >= 0),
  verification_status  TEXT NOT NULL DEFAULT 'not_submitted'
                       CHECK (verification_status IN ('not_submitted', 'pending', 'verified', 'rejected', 'suspended')),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (lga_id, state_id) REFERENCES lgas (id, state_id)
);
CREATE INDEX idx_businesses_location ON businesses (state_id, lga_id);

-- lga_id NULL means "the whole state"
CREATE TABLE business_coverage_areas (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  state_id     INTEGER NOT NULL REFERENCES states (id),
  lga_id       INTEGER,
  FOREIGN KEY (lga_id, state_id) REFERENCES lgas (id, state_id)
);
CREATE UNIQUE INDEX uq_coverage_state_wide ON business_coverage_areas (business_id, state_id) WHERE lga_id IS NULL;
CREATE UNIQUE INDEX uq_coverage_lga ON business_coverage_areas (business_id, lga_id) WHERE lga_id IS NOT NULL;
CREATE INDEX idx_coverage_lookup ON business_coverage_areas (state_id, lga_id);