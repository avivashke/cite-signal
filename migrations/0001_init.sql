-- CiteSignal Cloudflare D1 Schema (SQLite)

CREATE TABLE IF NOT EXISTS scans (
  id TEXT PRIMARY KEY,
  domain TEXT NOT NULL,
  url TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  industry TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Global',
  summary TEXT NOT NULL,
  geo_score INTEGER NOT NULL DEFAULT 0,
  crawler_status_json TEXT NOT NULL,
  signals_json TEXT NOT NULL,
  previews_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_scans_domain ON scans(domain);
CREATE INDEX IF NOT EXISTS idx_scans_created_at ON scans(created_at DESC);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  scan_id TEXT,
  customer_email TEXT NOT NULL,
  customer_name TEXT,
  domain TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  plan_id TEXT NOT NULL,
  billing_mode TEXT NOT NULL DEFAULT 'payment', -- 'payment' | 'subscription'
  article_count INTEGER NOT NULL,
  target_region TEXT NOT NULL DEFAULT 'Global',
  currency TEXT NOT NULL DEFAULT 'USD',
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'paid' | 'in_production' | 'published' | 'canceled' | 'refunded'
  stripe_session_id TEXT,
  stripe_payment_intent TEXT,
  stripe_subscription_id TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (scan_id) REFERENCES scans(id)
);

CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_stripe_session ON orders(stripe_session_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_articles (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  format_type TEXT NOT NULL,
  title TEXT NOT NULL,
  angle TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  body TEXT NOT NULL,
  target_keywords TEXT NOT NULL,
  publisher_tier TEXT NOT NULL DEFAULT 'Tier-1 Global Business & Tech',
  published_url TEXT,
  indexed_google INTEGER NOT NULL DEFAULT 0,
  cited_chatgpt INTEGER NOT NULL DEFAULT 0,
  cited_gemini INTEGER NOT NULL DEFAULT 0,
  cited_perplexity INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'queued', -- 'queued' | 'writing' | 'review' | 'published' | 'indexed'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE INDEX IF NOT EXISTS idx_order_articles_order_id ON order_articles(order_id);

CREATE TABLE IF NOT EXISTS activity_feed (
  id TEXT PRIMARY KEY,
  domain TEXT NOT NULL,
  industry TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'US',
  location_label TEXT NOT NULL,
  event_type TEXT NOT NULL, -- 'scanned' | 'client' | 'order'
  article_count INTEGER NOT NULL DEFAULT 5,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_activity_feed_created ON activity_feed(created_at DESC);

-- Seed realistic global initial network activity so the storefront launches with live social proof
INSERT OR IGNORE INTO activity_feed (id, domain, industry, country_code, location_label, event_type, article_count, created_at) VALUES
  ('act_01', 'nordicledger.io', 'Fintech & SaaS', 'SE', 'Stockholm, Sweden', 'order', 10, datetime('now', '-2 hours')),
  ('act_02', 'veloxrobotics.com', 'Industrial AI', 'US', 'Austin, Texas', 'client', 25, datetime('now', '-5 hours')),
  ('act_03', 'harborwealth.co.uk', 'Wealth Management', 'GB', 'London, UK', 'order', 10, datetime('now', '-9 hours')),
  ('act_04', 'kestrelcloud.de', 'Cloud Security', 'DE', 'Berlin, Germany', 'client', 15, datetime('now', '-1 day')),
  ('act_05', 'meridianhealth.ca', 'Digital Health', 'CA', 'Toronto, Canada', 'order', 5, datetime('now', '-1 day', '-4 hours')),
  ('act_06', 'pacificfreight.sg', 'Global Logistics', 'SG', 'Singapore', 'client', 10, datetime('now', '-2 days')),
  ('act_07', 'solarisdental.com.au', 'Healthcare & Clinics', 'AU', 'Sydney, Australia', 'order', 5, datetime('now', '-2 days', '-6 hours')),
  ('act_08', 'clearpathlegal.com', 'Corporate Law', 'US', 'New York, NY', 'client', 20, datetime('now', '-3 days')),
  ('act_09', 'alpinemobility.ch', 'CleanTech & EV', 'CH', 'Zurich, Switzerland', 'scanned', 5, datetime('now', '-3 days', '-3 hours')),
  ('act_10', 'vervecommerce.nl', 'E-Commerce SaaS', 'NL', 'Amsterdam, Netherlands', 'order', 10, datetime('now', '-4 days')),
  ('act_11', 'apexroofinggroup.com', 'Home Services', 'US', 'Denver, Colorado', 'client', 5, datetime('now', '-5 days')),
  ('act_12', 'luminaoptics.jp', 'Hardware & Optics', 'JP', 'Tokyo, Japan', 'scanned', 5, datetime('now', '-6 days'));
