# CiteSignal — Global AI Visibility (GEO) & Indexed PR Platform

**CiteSignal** is a full-stack global Generative Engine Optimization (GEO) and indexed PR article distribution platform built natively for **Cloudflare Workers**, **Cloudflare D1 (SQLite)**, and **Paddle Billing** (Merchant of Record — supports sellers in Colombia, Israel, Europe, US, and 200+ countries with automatic global VAT/Sales Tax handling).

## Key Features
- **Live Website & AI Crawler Scanner (`POST /api/scan`)**: Fetches live HTML, meta tags, JSON-LD structured data, and `robots.txt` rules for `GPTBot`, `PerplexityBot`, `ClaudeBot`, and `Google-Extended`. Computes a transparent 0–100 GEO Readiness Score.
- **5-Article GEO Preview Studio**: Automatically drafts 5 tailored, editable PR & editorial formats (Entity Authority Profile, Buyer Comparison Guide, Data & Benchmark Brief, Answer-Engine FAQ Digest, and Regional Market Spotlight).
- **Global Multi-Currency Billing (`USD`, `EUR`, `GBP`)**: Supports one-time PR packs (5, 10, 25 articles starting at $9.50/article) plus **Citation Guard** (recurring monthly subscription to prevent AI Citation Decay).
- **Paddle Billing Overlay Checkout & Verified Webhooks (`POST /api/checkout`, `POST /api/webhooks/paddle`)**: Native Workers fetch integration + Paddle.js v2 Overlay Checkout + Web Crypto HMAC-SHA256 `Paddle-Signature` verification. Runs seamlessly in Sandbox Demo Mode before keys are attached.
- **Cloudflare D1 Persistence**: Stores scans, orders, individual articles, indexing/citation statuses, and live global network activity.
- **Customer Order Tracking Portal & Admin Fulfillment API**: Customers track live publication & Google/ChatGPT/Gemini/Perplexity citation status by Order ID or email.

## Full Setup Guide (Cloudflare + D1 + Paddle)

### 1. Cloudflare D1 & Workers
```bash
npm install
npx wrangler d1 create citesignal-db
# Copy the returned database_id into wrangler.toml
npm run db:migrate:remote
npm run deploy
```

### 2. Paddle Billing Setup (Sandbox & Production)
1. Create a Paddle account at https://vendors.paddle.com (or Sandbox at https://sandbox-vendors.paddle.com).
2. In **Checkout → Checkout Settings**, set your **Default Payment Link** to your deployed site URL (e.g. `https://citesignal.<subdomain>.workers.dev`).
3. In **Developer Tools → Authentication**, create:
   - An **API Key** (`PADDLE_API_KEY`)
   - A **Client-Side Token** (`PADDLE_CLIENT_TOKEN`)
4. In **Developer Tools → Notifications**, add a Webhook destination:
   - URL: `https://<your-worker-domain>/api/webhooks/paddle`
   - Events: `transaction.completed`, `transaction.paid`, `subscription.canceled`
   - Copy the **Secret Key** (`PADDLE_WEBHOOK_SECRET`, starts with `pdl_ntfset_`).
5. Upload secrets to Cloudflare Workers:
   ```bash
   npx wrangler secret put PADDLE_API_KEY
   npx wrangler secret put PADDLE_CLIENT_TOKEN
   npx wrangler secret put PADDLE_WEBHOOK_SECRET
   npx wrangler secret put ADMIN_SECRET
   ```
6. When ready for live paying customers, change `PADDLE_ENV = "production"` in `wrangler.toml` and run `npm run deploy`.
