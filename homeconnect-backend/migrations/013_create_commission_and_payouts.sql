CREATE TABLE commission_settings (
  id              SERIAL PRIMARY KEY,
  rate_bps        INTEGER NOT NULL CHECK (rate_bps BETWEEN 0 AND 5000), -- 1000 = 10%
  effective_from  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      UUID REFERENCES users (id),
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- A starting example only. The admin changes it from the app and every change is kept as history.
INSERT INTO commission_settings (rate_bps, note) VALUES (1000, 'Initial example rate (10%)');

-- Payout details. The full account number is NOT stored; Paystack holds it. We keep only the last 4 digits.
ALTER TABLE businesses
  ADD COLUMN paystack_subaccount_code  TEXT UNIQUE,
  ADD COLUMN payout_bank_code          TEXT,
  ADD COLUMN payout_bank_name          TEXT,
  ADD COLUMN payout_account_name       TEXT,
  ADD COLUMN payout_account_last4      TEXT,
  ADD COLUMN payout_updated_at         TIMESTAMPTZ;