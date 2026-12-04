CREATE TABLE customer_profiles (
  user_id        UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  state_id       INTEGER NOT NULL,
  lga_id         INTEGER NOT NULL,
  neighbourhood  TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (lga_id, state_id) REFERENCES lgas (id, state_id)
);

CREATE TABLE customer_addresses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  label           TEXT NOT NULL,
  state_id        INTEGER NOT NULL,
  lga_id          INTEGER NOT NULL,
  neighbourhood   TEXT NOT NULL,
  street_address  TEXT NOT NULL,
  landmark        TEXT,
  is_default      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (lga_id, state_id) REFERENCES lgas (id, state_id)
);
CREATE INDEX idx_customer_addresses_user ON customer_addresses (user_id);
-- at most ONE default address per customer
CREATE UNIQUE INDEX uq_customer_default_address ON customer_addresses (user_id) WHERE is_default;