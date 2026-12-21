# Cloudflare Marketing Tooling Spec — CiteSignal
## Responsible Marketing/SEO/GEO Tooling on Existing Workers + D1

### Overview
Propose additional marketing/SEO/GEO tooling built on the existing Cloudflare Workers + D1 + KV stack.
All tooling is DRAFT/BUILD IN REPO ONLY — deploy requires Aviv's explicit approval.

### Components

#### 1. GEO Visibility Tracker (D1 + Cron)
- **Purpose:** Track how CiteSignal's own GEO score changes over time (eat your own dog food)
- **Implementation:** Weekly cron job that runs the scanner on citesignal.com itself, stores score in D1 `geo_snapshots` table
- **Data:** geo_score, crawler_status, schema_types, word_count, date
- **Cost:** 0 (uses existing Workers AI free allocation + D1)
- **Quota:** 1 scan/week = minimal

#### 2. UTM Link Tracker (D1 + Analytics)
- **Purpose:** Track which marketing channels drive scan starts and conversions
- **Implementation:** Extend `analytics_events` table with `utm_source`, `utm_medium`, `utm_campaign` columns
- **Migration:** `0007_marketing_utm.sql`
- **Data:** event_type, utm_source, utm_medium, utm_campaign, country, created_at
- **Cost:** 0 (D1 writes, already within free tier)

#### 3. Lead Capture Queue (Workers + D1)
- **Purpose:** Queue leads from scan reports for follow-up (human approval required before any send)
- **Implementation:** D1 table `marketing_leads` with status (pending/approved/sent/skipped)
- **Flow:** Scan report email capture → lead saved → human reviews in admin → approved → email queued → cron sends
- **Guardrail:** No automated sending; human approval gate before every send
- **Cost:** 0 (D1 + Cron, no external service)

#### 4. Draft Generator (Workers AI + D1)
- **Purpose:** Generate marketing draft content (social posts, blog outlines) using Workers AI
- **Implementation:** Admin endpoint `POST /api/admin/marketing/draft` → Workers AI generates draft → saved to D1 `marketing_drafts` table → human reviews/edits → approved → queued for publish
- **Guardrail:** Drafts only; human approval before any publish
- **Cost:** Uses Workers AI free allocation (10,000 neurons/day)

#### 5. Approval Queue (D1 + Admin UI)
- **Purpose:** Central place for Aviv to approve/reject marketing actions
- **Implementation:** D1 table `approval_queue` with type (draft/post/email/campaign), payload, status, reviewer, reviewed_at
- **Admin UI:** New tab in /admin for "Marketing Approvals"
- **Guardrail:** Nothing publishes or sends without status = 'approved' in the approval_queue table

### Migration: 0007_marketing_utm.sql (applied locally via wrangler; remote apply pending Aviv approval)

```sql
-- UTM tracking columns
ALTER TABLE analytics_events ADD COLUMN utm_source TEXT;
ALTER TABLE analytics_events ADD COLUMN utm_medium TEXT;
ALTER TABLE analytics_events ADD COLUMN utm_campaign TEXT;

-- Marketing leads table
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

-- Marketing drafts table
CREATE TABLE IF NOT EXISTS marketing_drafts (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL, -- 'social_post', 'blog_outline', 'email', 'pin'
  platform TEXT, -- 'instagram', 'pinterest', 'linkedin', 'twitter', 'blog'
  title TEXT,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- 'draft', 'approved', 'published', 'rejected'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at TEXT,
  published_at TEXT
);

-- Approval queue table
CREATE TABLE IF NOT EXISTS approval_queue (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL, -- 'draft', 'post', 'email', 'campaign', 'send'
  payload TEXT NOT NULL, -- JSON
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
  reviewer TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT
);

-- GEO snapshots table
CREATE TABLE IF NOT EXISTS geo_snapshots (
  id TEXT PRIMARY KEY,
  domain TEXT NOT NULL,
  geo_score INTEGER NOT NULL,
  crawler_status TEXT, -- JSON
  schema_types TEXT, -- JSON
  word_count INTEGER,
  scanned_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

### Deploy Steps (for Aviv approval)
1. Review migration SQL above
2. Run `npm run db:migrate:remote` to apply
3. Review and approve new admin endpoints
4. Deploy via `npm run deploy`
5. Verify new endpoints via health checks

### Cost/Quota Impact
- D1: ~5 new tables, minimal storage (free tier: 5GB)
- Workers AI: 1 scan/week + draft generation (free tier: 10,000 neurons/day)
- Cron: 1 additional weekly trigger (free tier: unlimited cron triggers)
- No external services, no spending

### Guardrails
- Human approval before any publish or send
- AI-generated content clearly labeled as AI-assisted
- No fake testimonials, impersonation, or spam
- Platform terms compliance
- Privacy: consent before email capture; unsubscribe in every email
- Rate limits: max 1 marketing email per lead per week
- No automated posting to any social platform
