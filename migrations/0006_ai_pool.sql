-- AI pool: provider health, cooldowns, daily quota counters and a response cache

CREATE TABLE IF NOT EXISTS ai_pool_state (
  provider_id TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  cooldown_until TEXT,
  calls_today INTEGER NOT NULL DEFAULT 0,
  day TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_cache (
  cache_key TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  family TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ai_cache_created ON ai_cache(created_at DESC);
