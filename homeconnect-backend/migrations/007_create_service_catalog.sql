CREATE TABLE service_categories (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  icon        TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE services (
  id           SERIAL PRIMARY KEY,
  category_id  INTEGER NOT NULL REFERENCES service_categories (id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  description  TEXT,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (category_id, name)
);
CREATE INDEX idx_services_category ON services (category_id);