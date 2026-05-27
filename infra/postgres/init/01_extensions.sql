-- Postgres extensions required by the platform. Loaded on first container boot
-- by the official Postgres image (entries in /docker-entrypoint-initdb.d run in
-- lexical order).
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
