CREATE TABLE states (
  id        SERIAL PRIMARY KEY,
  code      TEXT NOT NULL UNIQUE,
  name      TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE lgas (
  id        SERIAL PRIMARY KEY,
  state_id  INTEGER NOT NULL REFERENCES states (id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (state_id, name),
  -- lets other tables prove "this LGA belongs to this state" with a composite foreign key
  UNIQUE (id, state_id)
);

CREATE TABLE neighbourhoods (
  id      SERIAL PRIMARY KEY,
  lga_id  INTEGER NOT NULL REFERENCES lgas (id) ON DELETE CASCADE,
  name    TEXT NOT NULL,
  UNIQUE (lga_id, name)
);