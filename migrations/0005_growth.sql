-- Growth: campaign attribution on scans + email capture for shareable reports

ALTER TABLE scans ADD COLUMN utm_source TEXT;
ALTER TABLE scans ADD COLUMN utm_medium TEXT;
ALTER TABLE scans ADD COLUMN utm_campaign TEXT;

CREATE TABLE IF NOT EXISTS scan_leads (
  id TEXT PRIMARY KEY,
  scan_id TEXT NOT NULL,
  email TEXT NOT NULL,
  domain TEXT,
  geo_score INTEGER,
  source TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (scan_id) REFERENCES scans(id)
);

CREATE INDEX IF NOT EXISTS idx_scan_leads_email ON scan_leads(email);
CREATE INDEX IF NOT EXISTS idx_scan_leads_scan ON scan_leads(scan_id);
CREATE INDEX IF NOT EXISTS idx_scan_leads_created ON scan_leads(created_at DESC);
