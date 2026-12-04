CREATE TABLE verification_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id   UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved', 'rejected')),
  note          TEXT,
  submitted_at  TIMESTAMPTZ,
  reviewed_by   UUID REFERENCES users (id),
  reviewed_at   TIMESTAMPTZ,
  review_notes  TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- a business can only have one open (draft or pending) request at a time
CREATE UNIQUE INDEX uq_open_verification_request ON verification_requests (business_id)
  WHERE status IN ('draft', 'pending');
CREATE INDEX idx_verification_requests_status ON verification_requests (status);

CREATE TABLE verification_documents (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id         UUID NOT NULL REFERENCES verification_requests (id) ON DELETE CASCADE,
  business_id        UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  doc_type           TEXT NOT NULL CHECK (doc_type IN
                       ('government_id', 'business_registration', 'professional_certificate', 'work_sample', 'other')),
  original_name      TEXT NOT NULL,
  mime_type          TEXT NOT NULL,
  size_bytes         INTEGER NOT NULL,
  -- private storage reference. NEVER a public URL.
  storage_public_id  TEXT NOT NULL,
  storage_format     TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_verification_documents_request ON verification_documents (request_id);

CREATE TABLE business_badges (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  badge       TEXT NOT NULL CHECK (badge IN
                ('identity_verified', 'business_verified', 'certified_professional', 'top_rated')),
  awarded_by  UUID REFERENCES users (id),
  awarded_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, badge)
);