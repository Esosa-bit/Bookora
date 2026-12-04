-- gen_random_uuid() for primary keys, CITEXT for case-insensitive emails
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;