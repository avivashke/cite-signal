# CiteSignal — Global AI Visibility (GEO) & Indexed PR Distribution Platform

[![Live Site](https://img.shields.io/badge/Live%20App-cite--signal.com-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://cite-signal.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Hono](https://img.shields.io/badge/Hono-4.6-E36002?style=flat-square&logo=hono&logoColor=white)](https://hono.dev/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers/)
[![PayPal Checkout](https://img.shields.io/badge/Billing-PayPal%20Orders%20v2-00457C?style=flat-square&logo=paypal&logoColor=white)](https://developer.paypal.com/docs/api/orders/v2/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](./LICENSE)

**Live Production Site:** [cite-signal.com](https://cite-signal.com)

**CiteSignal** is a full-stack **Generative Engine Optimization (GEO)** and indexed PR article distribution SaaS platform engineered natively for **Cloudflare Workers**, **Cloudflare D1 (SQLite)**, **Hono**, and **PayPal Checkout Orders v2 REST API** (supporting Visa/Mastercard guest card checkout and PayPal across global multi-currency markets).

---

## Key Capabilities

- **Live Website & AI Crawler Readiness Scanner (`POST /api/scan`)**
  Fetches live HTML, metadata, OpenGraph tags, JSON-LD structured data, and `robots.txt` policies for `GPTBot`, `PerplexityBot`, `ClaudeBot`, and `Google-Extended`. Calculates a transparent **0–100 GEO Readiness Score** across four weighted dimensions (Entity Clarity, Structured Data, AI Crawler Access, and Third-Party Corroboration).
- **5-Article AI GEO Preview Studio**
  Automatically drafts 5 tailored editorial & PR formats per brand (*Entity Authority Profile*, *Buyer Comparison Guide*, *Data & Benchmark Brief*, *Answer-Engine FAQ Digest*, and *Regional Market Spotlight*) using a resilient, free-first **Freebuff API → OpenAI-compatible free tier → Gemini → Workers AI → Free Web LLM → Deterministic Template** pipeline.
- **Global Multi-Currency Billing (`USD`, `EUR`, `GBP`) via PayPal Orders v2 REST API**
  Zero-SDK Workers `fetch` integration (`src/services/paypal.ts`) with OAuth 2.0 client credentials, server-authoritative order creation (`POST /v2/checkout/orders`, `intent: "CAPTURE"`, guest card checkout + PayPal), and server-side capture verification on `GET /api/paypal/return` persisted to D1. Automatically runs in Sandbox Demo Mode when credentials are unset.
- **Cloudflare D1 Relational Persistence & Live Network Feed**
  Indexed SQLite tables (`scans`, `orders`, `order_articles`, `activity_feed`, `analytics_events`, `contact_messages`, `users`, `sessions`, `scan_leads`) managed via versioned Wrangler D1 migrations (`0001_init.sql` – `0006_ai_pool.sql`).
- **Customer Order Tracking, Admin Fulfillment & Technical SEO**
  Customers track live publication and citation status across Google, ChatGPT, Gemini, and Perplexity; operators manage fulfillment and receive automated daily digest emails via **Cloudflare Cron Triggers (`0 7 * * *`)** and **Resend**. Includes an in-page WhatsApp chat bubble widget, responsive hero engine strip, `robots.txt`, `sitemap.xml`, canonical tags, and installable PWA assets.

---

## Architecture Overview

```mermaid
flowchart LR
  User["Browser / PWA"] --> Edge["Cloudflare Worker (Hono API + Static Assets)"]
  Edge --> Scanner["Live HTML / JSON-LD / robots.txt Scanner"]
  Edge --> AI["AI Pipeline (Freebuff -> free tiers -> Gemini -> Workers AI -> Fallback)"]
  Edge --> D1["Cloudflare D1 (SQLite)"]
  Edge --> PayPal["PayPal Checkout Orders v2 REST API"]
  Cron["Cloudflare Cron (Daily 07:00 UTC)"] --> Edge
  Edge --> Resend["Resend Transactional & Digest Email"]
```

### Project Structure

```text
citesignal/
├── migrations/
│   ├── 0001_init.sql                    # Core scans, orders, articles & activity schema
│   ├── 0002_analytics_and_contact.sql   # Analytics events & contact submissions
│   ├── 0003_paypal.sql                  # PayPal order & capture ID persistence columns
│   ├── 0004_users_auth.sql              # Portal users & sessions
│   ├── 0005_growth.sql                  # UTM attribution columns & report leads
│   └── 0006_ai_pool.sql                 # AI pool health/quota state & response cache
├── public/                              # Responsive PWA frontend, SEO (robots.txt, sitemap.xml), legal & admin UI
├── src/
│   ├── index.ts                         # Hono Worker entrypoint, asset routing & Cron handler
│   ├── types.ts                         # Cloudflare Env bindings & domain TypeScript interfaces
│   ├── routes/
│   │   ├── scan.ts                      # POST /api/scan, GET /api/scans/:id
│   │   ├── checkout.ts                  # Plans, PayPal Orders v2 checkout, return capture & order lookup
│   │   ├── admin.ts                     # Secret-guarded admin overview, fulfillment & digest trigger
│   │   ├── activity.ts                  # Live network activity feed & aggregate stats
│   │   ├── analytics.ts                 # Public config, event tracking & contact intake
│   │   └── report.ts                    # Public /r/:id report page & report email capture
│   └── services/
│       ├── scanner.ts                   # Live HTML/JSON-LD/robots.txt parser & GEO scoring
│       ├── ai.ts                        # Prompts, validation & merging for the article generator
│       ├── aiPool.ts                    # Provider pool: routing, cooldowns, quotas, cache
│       ├── paypal.ts                    # Pure-fetch PayPal OAuth 2.0 & Orders v2 create/capture client
│       ├── catalog.ts                   # Pricing tiers & multi-currency conversion
│       └── email.ts                     # Resend transactional notifications & daily digest builder
├── wrangler.toml                        # Cloudflare Worker, D1 binding, custom domain & Cron config
└── .github/                             # Automated CI/CD workflows & Dependabot configuration
```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Worker health check and service status |
| `POST` | `/api/scan` | Run a live GEO crawl, score calculation, and 5-article preview generation |
| `GET` | `/api/scans/:id` | Retrieve a persisted scan report from D1 |
| `GET` | `/api/plans` | List available PR distribution packs and Citation Guard pricing |
| `POST` | `/api/checkout` | Create a D1 order and initialize a PayPal Orders v2 checkout session |
| `GET` | `/api/paypal/return` | Server-side PayPal capture verification and order fulfillment activation |
| `GET` | `/api/orders` & `/api/orders/:id` | Customer order & article publication/citation tracking lookup |
| `GET` | `/api/activity` & `/api/stats` | Live global network activity feed and metrics |
| `POST` | `/api/track` & `/api/contact` | Lightweight privacy-friendly analytics & contact form submission |
| `GET` | `/r/:id` | Public, shareable HTML report for a scan (score, crawlers, top 3 fixes) |
| `POST` | `/api/report/email` | Store a report lead and email the report link |
| `GET` | `/api/admin/ai/pool` | Pool providers with health, daily call counts and cooldowns (never keys) |
| `POST` | `/api/admin/ai/pool/reset` | Clear pool cooldowns and failure counters |
| `GET` | `/api/admin/ai/test` | One-line prompt through the pool; reports which provider answered |
| `GET/PATCH/POST` | `/api/admin/*` | Admin-secret-protected dashboard, fulfillment updates, AI article drafting & manual digest |

---

## Local Development & Setup

### Prerequisites
- Node.js `>= 20`
- Cloudflare account & Wrangler CLI (`npx wrangler login`)

### 1. Install & Run Locally
```bash
npm install
cp .dev.vars.example .dev.vars   # Add optional local secrets (runs in demo mode without keys)
npm run db:migrate:local
npm run dev
```

### 2. Typecheck
```bash
npm run typecheck
```

### 3. Production Deployment (Cloudflare Workers + D1)
```bash
npx wrangler d1 create citesignal-db
# Update database_id in wrangler.toml
npm run db:migrate:remote
npm run deploy
```

### 4. Configure Secrets
Upload secrets via Wrangler (never commit `.dev.vars` or live credentials):
```bash
npx wrangler secret put PAYPAL_CLIENT_ID
npx wrangler secret put PAYPAL_CLIENT_SECRET
npx wrangler secret put OPENAI_API_KEY     # Freebuff API key — primary AI content provider
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put ADMIN_SECRET
```

### 5. AI content pipeline (free-first)

Article previews and full drafts run through one **AI pool**: add a key to `AI_POOL_JSON` and the provider joins the chain, with no code change. Pool routing, cooldowns, daily caps and the response cache are documented in [docs/ai-pool.md](./docs/ai-pool.md).

The pool tries the healthy providers in priority order, only demoting one that has spent most of its free daily quota. Each step is optional; the first one that answers wins, and the deterministic template is the floor:

| Order | Provider | Needs | Cost |
|---|---|---|---|
| 1 | Freebuff API | `OPENAI_API_KEY` | paid API credits |
| 2 | Any OpenAI-compatible tier (Groq, OpenRouter `:free`, Cerebras, Mistral) | `AI_API_KEY` + `AI_BASE_URL` (+ `AI_MODEL`) | free tier |
| 3 | Google Gemini | `GEMINI_API_KEY` from AI Studio | free tier |
| 4 | Pollinations free web LLM | nothing | free |
| 5 | Cloudflare Workers AI | `[ai]` binding in `wrangler.toml` | free daily allocation |
| 6 | Deterministic template | nothing | free |

- **Freebuff:** `POST https://freebuff.com/api/v1/paid/chat/completions`, OpenAI-compatible, server-side only. Key from [freebuff.com/account/api](https://freebuff.com/account/api), then `npx wrangler secret put OPENAI_API_KEY`. Model via `FREEBUFF_MODEL` (default `deepseek/deepseek-v4-flash`); base URL via `FREEBUFF_API_URL`.
- **OpenAI-compatible free tier:** set `AI_BASE_URL` (for example `https://api.groq.com/openai/v1` or `https://openrouter.ai/api/v1`), `AI_API_KEY`, and optionally `AI_MODEL` (for OpenRouter use a `:free` model id).
- **Gemini:** free key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey); model `gemini-3.5-flash-lite`.
- **Workers AI:** the `AI` binding ships in `wrangler.toml`; model via `WORKERS_AI_MODEL` (default `@cf/meta/llama-3.3-70b-instruct-fp8-fast`).
- **Who calls it:** `POST /api/scan` (5 previews) and `POST /api/admin/articles/:id/generate` (full article). Keys stay in the Worker and are never sent to the browser.
- **Prompts carry verified scan facts** (score, JSON-LD types, blocked crawlers, word count) so the model writes from data instead of guessing.

#### Free AI in two minutes

No paid account is needed for the chain to produce real articles:

1. **Gemini (recommended free option):** create a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) — free tier, no card — then `npx wrangler secret put GEMINI_API_KEY` (locally: put it in `.dev.vars`).
2. **Groq or OpenRouter (also free):** create a key, then set `AI_API_KEY`, `AI_BASE_URL` (`https://api.groq.com/openai/v1` or `https://openrouter.ai/api/v1`) and `AI_MODEL` (OpenRouter: a `:free` model id).
3. **Verify it:** sign in to `/admin` and open `GET /api/admin/ai/test` — it returns the provider that answered and a short sample.

Keyless providers are the floor, not the plan: Pollinations allows one reply per 45 seconds per IP, and Workers AI's free allocation is 10,000 neurons per day (it resets daily and is shared with everything else on the account). Both are enough to prove the pipeline; a free Gemini key is what makes the 5-article preview reliable.

Run `npm run db:migrate:local` (or `db:migrate:remote`) after pulling: migration `0005` adds the UTM columns and the `scan_leads` table.

---

## Security & Privacy

See [SECURITY.md](./SECURITY.md) for payment verification, admin authentication controls, and vulnerability disclosure guidelines.

## License

This project is licensed under the [MIT License](./LICENSE).
