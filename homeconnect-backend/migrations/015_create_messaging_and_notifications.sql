CREATE TABLE conversations (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  business_id             UUID NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  last_message_at         TIMESTAMPTZ,
  customer_last_read_at   TIMESTAMPTZ,
  business_last_read_at   TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- exactly one conversation per customer and business pair
  UNIQUE (customer_id, business_id)
);
CREATE INDEX idx_conversations_business ON conversations (business_id, last_message_at DESC);
CREATE INDEX idx_conversations_customer ON conversations (customer_id, last_message_at DESC);

CREATE TABLE messages (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seq              BIGSERIAL NOT NULL UNIQUE, -- gives messages a stable order and a simple "older than" cursor
  conversation_id  UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  sender_id        UUID NOT NULL REFERENCES users (id),
  request_id       UUID REFERENCES service_requests (id) ON DELETE SET NULL,
  body             TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_messages_conversation ON messages (conversation_id, seq DESC);

CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type        TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT,
  link        TEXT,                 -- an in-app path such as /business/requests/<id>
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user ON notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications (user_id) WHERE read_at IS NULL;

-- One row per reminder that has been sent. The primary key is what stops a reminder going out twice.
CREATE TABLE booking_reminders (
  booking_id  UUID NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (booking_id, kind)
);