-- Images uploaded from the admin editor. D1 allows 2 MB per row; the browser
-- shrinks large photos before upload, so they stay well under that.
CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL
);
