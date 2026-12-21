-- UTM tracking columns (dev-safe: ALTER ADD COLUMN is nullable, no data loss)
ALTER TABLE analytics_events ADD COLUMN utm_source TEXT;
ALTER TABLE analytics_events ADD COLUMN utm_medium TEXT;
ALTER TABLE analytics_events ADD COLUMN utm_campaign TEXT;

-- Marketing leads table (dev-safe: CREATE IF NOT EXISTS, no existing data touched)
CREATE TABLE IF NOT EXISTS marketing_leads (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  domain TEXT,
  geo_score INTEGER,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at TEXT,
  sent_at TEXT
);

-- Marketing drafts table (dev-safe: CREATE IF NOT EXISTS, no existing data touched)
CREATE TABLE IF NOT EXISTS marketing_drafts (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  platform TEXT,
  title TEXT,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at TEXT,
  published_at TEXT
);

-- Approval queue table (dev-safe: CREATE IF NOT EXISTS, no existing data touched)
CREATE TABLE IF NOT EXISTS approval_queue (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewer TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT
);

-- GEO snapshots table (dev-safe: CREATE IF NOT EXISTS, no existing data touched)
CREATE TABLE IF NOT EXISTS geo_snapshots (
  id TEXT PRIMARY KEY,
  domain TEXT NOT NULL,
  geo_score INTEGER NOT NULL,
  crawler_status TEXT,
  schema_types TEXT,
  word_count INTEGER,
  scanned_at TEXT NOT NULL DEFAULT (datetime('now'))
);
