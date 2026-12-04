CREATE TABLE bookings (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id             UUID NOT NULL UNIQUE REFERENCES service_requests (id),
  quotation_id           UUID NOT NULL UNIQUE REFERENCES quotations (id),
  customer_id            UUID NOT NULL REFERENCES users (id),
  business_id            UUID NOT NULL REFERENCES businesses (id),
  status                 TEXT NOT NULL DEFAULT 'quotation_accepted' CHECK (status IN (
                           'quotation_accepted', 'confirmed', 'professional_assigned', 'on_the_way',
                           'work_started', 'in_progress', 'work_completed', 'customer_confirmed', 'cancelled')),
  agreed_total_kobo      BIGINT NOT NULL CHECK (agreed_total_kobo > 0),
  -- the accepted quotation exactly as it was, so later edits can never change the agreement
  quote_snapshot         JSONB NOT NULL,
  assigned_to            TEXT,
  scheduled_start        DATE,
  cancelled_by           TEXT CHECK (cancelled_by IN ('customer', 'business')),
  cancel_reason          TEXT,
  customer_confirmed_at  TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_bookings_customer ON bookings (customer_id, created_at DESC);
CREATE INDEX idx_bookings_business ON bookings (business_id, created_at DESC);

CREATE TABLE booking_status_history (
  id          BIGSERIAL PRIMARY KEY,
  booking_id  UUID NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  status      TEXT NOT NULL,
  changed_by  UUID REFERENCES users (id),
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_booking_history_booking ON booking_status_history (booking_id, id);