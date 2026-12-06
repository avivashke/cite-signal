# CiteSignal — Global AI Visibility (GEO) & Indexed PR Platform

**CiteSignal** is a full-stack global Generative Engine Optimization (GEO) and indexed PR article distribution platform built natively for **Cloudflare Workers**, **Cloudflare D1 (SQLite)**, and **Stripe Checkout**.

## Key Features
- **Live Website & AI Crawler Scanner (`POST /api/scan`)**: Fetches live HTML, meta tags, JSON-LD structured data, and `robots.txt` rules for `GPTBot`, `PerplexityBot`, `ClaudeBot`, and `Google-Extended`. Computes a transparent 0–100 GEO Readiness Score.
- **5-Article GEO Preview Studio**: Automatically drafts 5 tailored, editable PR & editorial formats (Entity Authority Profile, Buyer Comparison Guide, Data & Benchmark Brief, Answer-Engine FAQ Digest, and Regional Market Spotlight).
- **Global Multi-Currency Billing (`USD`, `EUR`, `GBP`)**: Supports one-time PR packs (5, 10, 25 articles starting at $9.50/article) plus **Citation Guard** (recurring monthly subscription to prevent AI Citation Decay).
- **Stripe Checkout & Verified Webhooks (`POST /api/checkout`, `POST /api/webhooks/stripe`)**: Native Workers fetch integration + Web Crypto HMAC-SHA256 webhook signature verification. Runs seamlessly in Sandbox Mode before keys are attached.
- **Cloudflare D1 Persistence**: Stores scans, orders, individual articles, indexing/citation statuses, and live global network activity.
- **Customer Order Tracking Portal & Admin Fulfillment API**: Customers track live publication & Google/ChatGPT/Gemini/Perplexity citation status by Order ID or email.

## Quick Deploy to Cloudflare

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create Cloudflare D1 database**
   ```bash
   npx wrangler d1 create citesignal-db
   ```
   Copy the returned `database_id` into `wrangler.toml`.

3. **Apply D1 database migrations**
   ```bash
   npm run db:migrate:remote
   ```

4. **Set production secrets (Stripe & Admin)**
   ```bash
   npx wrangler secret put STRIPE_SECRET_KEY
   npx wrangler secret put STRIPE_WEBHOOK_SECRET
   npx wrangler secret put ADMIN_SECRET
   ```
   Configure your Stripe Webhook endpoint to point to:
   `https://<your-worker-domain>/api/webhooks/stripe`
   Listening for `checkout.session.completed` and `customer.subscription.deleted`.

5. **Deploy to Cloudflare Workers**
   ```bash
   npm run deploy
   ```
