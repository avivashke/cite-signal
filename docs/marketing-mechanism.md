# Marketing Mechanism & Best Platforms — CiteSignal
## Ranked Platform Choice + Funnel + Metrics

### Funnel (Discovery → Free Scan/Report → Email Capture → Paid Offer → Follow-up/Referral)

```
Discovery (search/social)
  → Free AI Visibility Scan (POST /api/scan)
  → Public Report Page (/r/:id)
  → Email Capture (POST /api/report/email)
  → Paid Offer (checkout: Starter $47.50 / Growth $89 / Agency $197.50 / Citation Guard $68/mo)
  → Order Confirmation Email
  → Fulfilment (5-25 articles published)
  → Follow-up: 30-day citation check, upgrade to Citation Guard
  → Referral: "Share your GEO score" → invite colleague
```

### Platform Ranking (by fit for CiteSignal's B2B SaaS + GEO positioning)

| Rank | Platform | Why it fits | Content type | Expected CAC | Priority |
|------|----------|-------------|--------------|-------------|----------|
| 1 | **Google Search / SEO** | High-intent queries: "how to get cited by ChatGPT", "GEO vs SEO", "AI visibility". Existing guide pages already target these. | Long-form guides, data studies, comparison pages | Low (organic) | High |
| 2 | **LinkedIn** | B2B decision-makers (marketing directors, founders, agencies). GEO/SEO thought leadership. | Text posts, carousel PDFs, case studies, video | Medium | High |
| 3 | **Twitter/X** | Tech-savvy marketers, AI/SEO community. Quick insights, data points, threads. | Threads, data tweets, short video | Medium | Medium |
| 4 | **YouTube** | "How to rank in ChatGPT" tutorials, tool demos, GEO explainers. Long-form. | Tutorials, screen recordings, interviews | Medium-High | Medium |
| 5 | **Reddit** | r/SEO, r/marketing, r/SaaS — high intent, but strict self-promo rules. | Helpful answers, data shares, AMAs | Low | Medium |
| 6 | **Instagram** | Visual brand awareness, AI-influencer persona. Lower B2B intent but good for top-of-funnel. | Reels, carousels, stories | Medium | Low-Med |
| 7 | **Pinterest** | Evergreen visual content, SEO keywords, drives traffic to guides. | Infographics, pin graphics, listicles | Low | Low-Med |
| 8 | **TikTok** | Short-form video, younger marketers. Lower B2B intent. | Short video, trends | Medium | Low |

### Key Metrics to Track

| Metric | What it measures | Source |
|--------|-----------------|--------|
| Scan starts | Free scan initiated | POST /api/scan |
| Scan completions | Scan returned results | /api/scan response |
| Report views | Public report opened | GET /r/:id |
| Email captures | Report lead saved | POST /api/report/email |
| Checkout opens | Checkout session created | POST /api/checkout |
| Orders created | Order persisted in D1 | orders table |
| Paid conversions | PayPal capture verified | /api/paypal/return |
| Revenue | Amount captured | order.amount_cents |
| Email open rate | Resend delivery | Resend dashboard |
| Referral shares | "Share your GEO score" clicks | analytics_events |

### UTM Tracking (Cloudflare tooling)

- Every outbound link from marketing should include `?utm_source=platform&utm_medium=content&utm_campaign=campaign_name`
- Track via `analytics_events` table (`event_type = 'click'`, `label` includes UTM params)
- Daily digest email summarizes top clicks and countries

### Content Pillars

1. **GEO Education** — "What is GEO?", "GEO vs SEO", "How to get cited by ChatGPT"
2. **Data & Research** — Monthly AI crawler access study, industry benchmarks
3. **Case Studies** — Before/after GEO scores, citation examples (real clients only, no fake testimonials)
4. **Tool Demos** — Free scan walkthroughs, preview generation demos
5. **Comparison** — CiteSignal vs Profound, Peec AI, Otterly, etc.

### Guardrails

- No fake testimonials, impersonation, or spam
- AI-generated content must be clearly labeled as AI-assisted
- All marketing claims must be backed by real data
- Human approval required before any publish or send
- Platform terms compliance (no scraping, no bot automation)
- Privacy: consent before email capture; unsubscribe option in every email
