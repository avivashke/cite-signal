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
  Automatically drafts 5 tailored editorial & PR formats per brand (*Entity Authority Profile*, *Buyer Comparison Guide*, *Data & Benchmark Brief*, *Answer-Engine FAQ Digest*, and *Regional Market Spotlight*) using a resilient **Gemini 2.5 Flash → Free Web LLM → Deterministic Template** fallback pipeline.
- **Global Multi-Currency Billing (`USD`, `EUR`, `GBP`) via PayPal Orders v2 REST API**
  Zero-SDK Workers `fetch` integration (`src/services/paypal.ts`) with OAuth 2.0 client credentials, server-authoritative order creation (`POST /v2/checkout/orders`, `intent: "CAPTURE"`, guest card checkout + PayPal), and server-side capture verification on `GET /api/paypal/return` persisted to D1. Automatically runs in Sandbox Demo Mode when credentials are unset.
- **Cloudflare D1 Relational Persistence & Live Network Feed**
  Six indexed SQLite tables (`scans`, `orders`, `order_articles`, `activity_feed`, `analytics_events`, `contact_messages`) managed via versioned Wrangler D1 migrations (`0001_init.sql` – `0003_paypal.sql`).
- **Customer Order Tracking, Admin Fulfillment & Technical SEO**
  Customers track live publication and citation status across Google, ChatGPT, Gemini, and Perplexity; operators manage fulfillment and receive automated daily digest emails via **Cloudflare Cron Triggers (`0 7 * * *`)** and **Resend**. Includes an in-page WhatsApp chat bubble widget, responsive hero engine strip, `robots.txt`, `sitemap.xml`, canonical tags, and installable PWA assets.

---

## Architecture Overview

```mermaid
flowchart LR
  User["Browser / PWA"] --> Edge["Cloudflare Worker (Hono API + Static Assets)"]
  Edge --> Scanner["Live HTML / JSON-LD / robots.txt Scanner"]
  Edge --> AI["AI Pipeline (Gemini 2.5 Flash -> Fallback)"]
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
│   └── 0003_paypal.sql                  # PayPal order & capture ID persistence columns
├── public/                              # Responsive PWA frontend, SEO (robots.txt, sitemap.xml), legal & admin UI
├── src/
│   ├── index.ts                         # Hono Worker entrypoint, asset routing & Cron handler
│   ├── types.ts                         # Cloudflare Env bindings & domain TypeScript interfaces
│   ├── routes/
│   │   ├── scan.ts                      # POST /api/scan, GET /api/scans/:id
│   │   ├── checkout.ts                  # Plans, PayPal Orders v2 checkout, return capture & order lookup
│   │   ├── admin.ts                     # Secret-guarded admin overview, fulfillment & digest trigger
│   │   ├── activity.ts                  # Live network activity feed & aggregate stats
│   │   └── analytics.ts                 # Public config, event tracking & contact intake
│   └── services/
│       ├── scanner.ts                   # Live HTML/JSON-LD/robots.txt parser & GEO scoring
│       ├── ai.ts                        # Gemini 2.5 Flash + resilient fallback article generator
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
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put ADMIN_SECRET
```

---

## Security & Privacy

See [SECURITY.md](./SECURITY.md) for payment verification, admin authentication controls, and vulnerability disclosure guidelines.

## License

This project is licensed under the [MIT License](./LICENSE).
