CREATE TABLE disputes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    UUID NOT NULL REFERENCES bookings (id),
  opened_by     UUID NOT NULL REFERENCES users (id),
  opener_role   TEXT NOT NULL CHECK (opener_role IN ('customer', 'business')),
  category      TEXT NOT NULL CHECK (category IN
                  ('no_show', 'poor_work', 'incorrect_charges', 'property_damage', 'payment_issue', 'misleading_info', 'other')),
  description   TEXT NOT NULL CHECK (char_length(description) BETWEEN 20 AND 3000),
  status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved')),
  assigned_to   UUID REFERENCES users (id),
  outcome       TEXT CHECK (outcome IN ('customer_favoured', 'business_favoured', 'shared', 'no_action')),
  resolution    TEXT,
  resolved_by   UUID REFERENCES users (id),
  resolved_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- a dispute cannot be "resolved" without a decision and an explanation
  CONSTRAINT chk_resolved_has_decision CHECK (status <> 'resolved' OR (outcome IS NOT NULL AND resolution IS NOT NULL))
);
-- only one unresolved dispute per booking
CREATE UNIQUE INDEX uq_open_dispute_per_booking ON disputes (booking_id) WHERE status IN ('open', 'under_review');
CREATE INDEX idx_disputes_opened_by ON disputes (opened_by);

CREATE TABLE dispute_messages (
  id           BIGSERIAL PRIMARY KEY,
  dispute_id   UUID NOT NULL REFERENCES disputes (id) ON DELETE CASCADE,
  author_id    UUID NOT NULL REFERENCES users (id),
  author_role  TEXT NOT NULL CHECK (author_role IN ('customer', 'business', 'admin')),
  body         TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_dispute_messages_dispute ON dispute_messages (dispute_id, id);

CREATE TABLE dispute_evidence (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispute_id         UUID NOT NULL REFERENCES disputes (id) ON DELETE CASCADE,
  uploaded_by        UUID NOT NULL REFERENCES users (id),
  original_name      TEXT NOT NULL,
  mime_type          TEXT NOT NULL,
  size_bytes         INTEGER NOT NULL,
  storage_public_id  TEXT NOT NULL, -- private storage reference, never a public URL
  storage_format     TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_dispute_evidence_dispute ON dispute_evidence (dispute_id);

-- Refunds can now be started from the app (through Paystack), so they have a status.
ALTER TABLE refunds
  ADD COLUMN status              TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'pending', 'processed', 'failed')),
  ADD COLUMN source              TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'paystack')),
  ADD COLUMN paystack_refund_id  TEXT,
  ADD COLUMN dispute_id          UUID REFERENCES disputes (id),
  ADD COLUMN updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW();