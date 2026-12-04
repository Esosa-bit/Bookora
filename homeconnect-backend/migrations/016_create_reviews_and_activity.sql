-- Lets reviews prove that the reviewer and the business really are the two parties of the booking.
ALTER TABLE bookings ADD CONSTRAINT uq_booking_parties UNIQUE (id, customer_id, business_id);

CREATE TABLE reviews (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id             UUID NOT NULL UNIQUE, -- one review per booking
  customer_id            UUID NOT NULL,
  business_id            UUID NOT NULL,
  rating                 SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment                TEXT NOT NULL DEFAULT '' CHECK (char_length(comment) <= 2000),
  status                 TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  hidden_reason          TEXT,
  hidden_by              UUID REFERENCES users (id),
  hidden_at              TIMESTAMPTZ,
  business_response      TEXT CHECK (business_response IS NULL OR char_length(business_response) BETWEEN 1 AND 1000),
  business_responded_at  TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (booking_id, customer_id, business_id) REFERENCES bookings (id, customer_id, business_id)
);
CREATE INDEX idx_reviews_business_published ON reviews (business_id, created_at DESC) WHERE status = 'published';
CREATE INDEX idx_reviews_customer ON reviews (customer_id);

CREATE TABLE review_reports (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id    UUID NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
  reporter_id  UUID NOT NULL REFERENCES users (id),
  reason       TEXT NOT NULL CHECK (char_length(reason) BETWEEN 5 AND 500),
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'upheld', 'dismissed')),
  resolved_by  UUID REFERENCES users (id),
  resolved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (review_id, reporter_id)
);

CREATE TABLE activity_logs (
  id           BIGSERIAL PRIMARY KEY,
  actor_id     UUID REFERENCES users (id) ON DELETE SET NULL,
  actor_role   TEXT,
  action       TEXT NOT NULL,
  entity_type  TEXT,
  entity_id    TEXT,
  details      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_activity_created ON activity_logs (created_at DESC);
CREATE INDEX idx_activity_entity ON activity_logs (entity_type, entity_id);