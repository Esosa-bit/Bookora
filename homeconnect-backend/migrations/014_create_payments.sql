CREATE TABLE payments (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id              UUID NOT NULL REFERENCES bookings (id),
  customer_id             UUID NOT NULL REFERENCES users (id),
  business_id             UUID NOT NULL REFERENCES businesses (id),
  kind                    TEXT NOT NULL CHECK (kind IN ('deposit', 'balance', 'full')),
  amount_kobo             BIGINT NOT NULL CHECK (amount_kobo > 0),
  currency                TEXT NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  status                  TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed', 'abandoned')),
  reference               TEXT NOT NULL UNIQUE,
  paystack_transaction_id TEXT,
  access_code             TEXT,
  channel                 TEXT,
  gateway_response        TEXT,
  -- Commission is worked out when the payment starts and saved with the rate used.
  commission_bps          INTEGER NOT NULL CHECK (commission_bps BETWEEN 0 AND 5000),
  commission_kobo         BIGINT NOT NULL CHECK (commission_kobo >= 0),
  business_amount_kobo    BIGINT NOT NULL,
  paid_at                 TIMESTAMPTZ,
  verified_at             TIMESTAMPTZ,
  needs_review            BOOLEAN NOT NULL DEFAULT FALSE,
  review_note             TEXT,
  is_demo                 BOOLEAN NOT NULL DEFAULT FALSE, -- true only for seeded demo records (Phase 9)
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_commission_within_amount CHECK (commission_kobo <= amount_kobo),
  CONSTRAINT chk_split_adds_up CHECK (business_amount_kobo = amount_kobo - commission_kobo)
);
CREATE INDEX idx_payments_booking ON payments (booking_id);
CREATE INDEX idx_payments_business ON payments (business_id, created_at DESC);
CREATE INDEX idx_payments_customer ON payments (customer_id, created_at DESC);
CREATE UNIQUE INDEX uq_payments_paystack_id ON payments (paystack_transaction_id) WHERE paystack_transaction_id IS NOT NULL;

-- Every webhook we receive, once. The unique key is what stops duplicates being processed twice.
CREATE TABLE paystack_webhook_events (
  id           BIGSERIAL PRIMARY KEY,
  dedupe_key   TEXT NOT NULL UNIQUE,
  event        TEXT NOT NULL,
  reference    TEXT,
  status       TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processed', 'ignored', 'failed')),
  error        TEXT,
  attempts     INTEGER NOT NULL DEFAULT 1,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

-- Refunds the admin has made (in the Paystack dashboard) and recorded here.
CREATE TABLE refunds (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id      UUID NOT NULL REFERENCES payments (id),
  amount_kobo     BIGINT NOT NULL CHECK (amount_kobo > 0),
  reason          TEXT NOT NULL,
  reference_note  TEXT,
  recorded_by     UUID NOT NULL REFERENCES users (id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_refunds_payment ON refunds (payment_id);