CREATE TABLE business_services (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id          UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  service_id           INTEGER NOT NULL REFERENCES services (id),
  pricing_type         TEXT NOT NULL CHECK (pricing_type IN ('fixed', 'range', 'starting', 'quote')),
  price_min_kobo       BIGINT,
  price_max_kobo       BIGINT,
  inspection_fee_kobo  BIGINT CHECK (inspection_fee_kobo IS NULL OR inspection_fee_kobo BETWEEN 0 AND 10000000000),
  emergency_fee_kobo   BIGINT CHECK (emergency_fee_kobo IS NULL OR emergency_fee_kobo BETWEEN 0 AND 10000000000),
  materials_included   BOOLEAN NOT NULL DEFAULT FALSE,
  notes                TEXT,
  is_active            BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, service_id),
  -- the database refuses a price shape that does not match the pricing type
  CONSTRAINT chk_price_shape CHECK (
    (pricing_type = 'quote'    AND price_min_kobo IS NULL AND price_max_kobo IS NULL)
 OR (pricing_type = 'fixed'    AND price_min_kobo BETWEEN 1 AND 10000000000 AND price_max_kobo = price_min_kobo)
 OR (pricing_type = 'starting' AND price_min_kobo BETWEEN 1 AND 10000000000 AND price_max_kobo IS NULL)
 OR (pricing_type = 'range'    AND price_min_kobo BETWEEN 1 AND 10000000000
                               AND price_max_kobo BETWEEN price_min_kobo AND 10000000000)
  )
);
CREATE INDEX idx_business_services_service ON business_services (service_id) WHERE is_active;
CREATE INDEX idx_business_services_business ON business_services (business_id);

-- weekday: 0 = Sunday ... 6 = Saturday
CREATE TABLE business_hours (
  business_id  UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  weekday      SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  is_open      BOOLEAN NOT NULL,
  open_time    TIME,
  close_time   TIME,
  PRIMARY KEY (business_id, weekday),
  CHECK (NOT is_open OR (open_time IS NOT NULL AND close_time IS NOT NULL AND close_time > open_time))
);

CREATE TABLE business_unavailable_dates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  unavailable_on  DATE NOT NULL,
  reason          TEXT,
  UNIQUE (business_id, unavailable_on)
);

-- Rating, jobs and emergency support. Ratings and jobs are filled in by later phases
-- (reviews, bookings). Until then they stay at their defaults and add nothing to ranking.
ALTER TABLE businesses
  ADD COLUMN accepts_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN rating_avg        NUMERIC(3, 2) CHECK (rating_avg IS NULL OR rating_avg BETWEEN 1 AND 5),
  ADD COLUMN rating_count      INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN completed_jobs    INTEGER NOT NULL DEFAULT 0;