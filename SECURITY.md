# Security Policy — CiteSignal

## Supported Versions
Only the latest `main` branch deployed to Cloudflare Workers is actively maintained with security updates.

## Reporting a Vulnerability
Please report any suspected security vulnerabilities privately to:
- **Email:** `avivashke95@gmail.com`
- **Target Response SLA:** Initial acknowledgment within 72 hours.

## Implemented Security Controls
- **Server-Authoritative Payment Capture:** PayPal Checkout Orders v2 transactions are created and captured exclusively server-side (`src/services/paypal.ts`, `GET /api/paypal/return`) using OAuth 2.0 client credentials—clients cannot forge paid order states.
- **Secrets Isolation:** All API credentials (`PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`, `ADMIN_SECRET`) are stored exclusively as Cloudflare Worker Secrets—never committed to source control.
- **Admin Route Protection:** `/api/admin/*` endpoints require explicit `ADMIN_SECRET` verification before exposing order or fulfillment operations.
- **SQL Safety:** All Cloudflare D1 queries use parameterized prepared statements (`.bind(...)`).
- **Automated CI Hygiene:** Dependencies are tracked via Dependabot and secret files (`.env`, `.dev.vars`) are excluded via `.gitignore`.
