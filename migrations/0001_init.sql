-- The blog database: posts, the five admin accounts and their sessions.
-- The Worker also creates these tables on first use, so a fresh database
-- works without running this file by hand.

CREATE TABLE IF NOT EXISTS posts (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  dek TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'blog',
  section TEXT NOT NULL DEFAULT 'blog',
  tags TEXT NOT NULL DEFAULT '[]',
  author TEXT NOT NULL DEFAULT 'bhayushki',
  published_on TEXT NOT NULL,
  cover TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '[]',
  hero INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS posts_date ON posts (published_on DESC);

CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  slot INTEGER NOT NULL UNIQUE,
  username TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'admin',
  password TEXT,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS admins_email ON admins (lower(email)) WHERE email <> '';
CREATE UNIQUE INDEX IF NOT EXISTS admins_username ON admins (lower(username));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
