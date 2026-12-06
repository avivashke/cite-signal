# Security Policy — CiteSignal

## Supported Versions
Only the latest `main` branch deployed to Cloudflare Workers is actively maintained with security updates.

## Reporting a Vulnerability
Please report any suspected security vulnerabilities privately to:
- **Email:** `avivashke95@gmail.com`
- **Target Response SLA:** Initial acknowledgment within 72 hours.

## Implemented Security Controls
- **Webhook Integrity:** Paddle webhook payloads (`POST /api/webhooks/paddle`) are verified with Web Crypto HMAC-SHA256 signatures and constant-time comparison (`timingSafeEqual`).
- **Secrets Isolation:** All API keys (`PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `RESEND_API_KEY`, `ADMIN_SECRET`) are stored exclusively as Cloudflare Worker Secrets—never committed to source control.
- **Admin Route Protection:** `/api/admin/*` endpoints require explicit `ADMIN_SECRET` verification before exposing order or fulfillment operations.
- **SQL Safety:** All Cloudflare D1 queries use parameterized prepared statements (`.bind(...)`).
- **Automated CI Hygiene:** GitHub Actions blocks commits tracking `.env` or `.dev.vars` files and enforces TypeScript type-checking and `npm audit`.
