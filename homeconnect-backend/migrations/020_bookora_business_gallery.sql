-- Additional public-facing portfolio content for Bookora businesses.
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS instagram_handle TEXT;

ALTER TABLE business_services
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER NOT NULL DEFAULT 60
  CHECK (duration_minutes BETWEEN 10 AND 1440);

UPDATE platform_settings SET value = 'support@bookora.example', updated_at = NOW()
WHERE key = 'support_email' AND value = 'support@homeconnect.example';
