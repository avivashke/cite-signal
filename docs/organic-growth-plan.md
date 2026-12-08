# CiteSignal — Organic Growth Plan

Drafted December 2026 from a live audit of `cite-signal.com` plus the repository.
Goal: first paying customers without paid ads, using the product itself as the acquisition channel.

---

## 1. Where the funnel stands today

### What is already strong (verified)

| Item | Status |
|---|---|
| `robots.txt` | Allows GPTBot, PerplexityBot, ClaudeBot, Google-Extended |
| `llms.txt` | Present, with offer, pricing and key pages |
| JSON-LD | Organization / WebSite / FAQ graph on the home page |
| Canonicals, sitemap, PWA manifest | Present |
| Google Search Console | Verified (`google6510e5f188e6831d.html`) |
| Free offer | Scan + 5 article previews, no card required |
| Price point | $7.90–$9.50 per article, $68/mo recurring |

Technical SEO is not the bottleneck. Distribution and conversion are.

### The four leaks, in order of cost

1. **No email capture anywhere in the scan flow.** A visitor gets a score and 5 drafts, then leaves and is unreachable forever. This is the most expensive leak: every other channel's traffic is thrown away.
2. **Scan results are not shareable.** `/api/scans/:id` returns JSON, but there is no public human-readable report URL. Nothing a user can post, link or send to a client — so the free tool produces zero backlinks and zero word of mouth.
3. **Thin surface area.** The sitemap has 7 URLs, of which 4 are content. There is no blog, no industry pages, no comparison pages, no case studies with real names. Nothing for Google to rank and nothing for an AI engine to quote.
4. **Weak social previews.** `og:image` points at `icon-512.png` (a square icon) while `twitter:card` is `summary_large_image`. Every share on X, LinkedIn, WhatsApp and Slack renders badly — and this product is shared in chats.

---

## 2. Positioning wedge

The category is crowded with measurement: Profound, Peec AI, Otterly.AI, Semrush AI Visibility, Ahrefs Brand Radar, Scrunch, AthenaHQ, SE Ranking, LLMrefs, Rankscale.

They all answer *"am I visible?"*. Almost none of them answer *"make me visible."*

That is CiteSignal's entire opening:

> **The AI visibility tools tell you that ChatGPT doesn't mention you. CiteSignal publishes the third-party articles that make it.**

Every headline, directory description and outreach line should attack that gap. "Tracking" is a dashboard; "distribution" is the fix. Do not compete on prompt-tracking features — compete on published, indexed, citable output.

---

## 3. The three growth engines

### A. Turn the free scanner into a link machine

The scanner is the only asset that produces something a stranger wants to show someone else. Make it shareable:

- Public report page `/r/<scanId>`: score, the four sub-scores, crawler access table, the three highest-impact fixes, and a CTA. Server-rendered HTML with its own `<title>`/description so it can rank for `"<domain> AI visibility"`.
- A "Share this report" button producing a pre-written post: *"Our site scores 38/100 on AI visibility. ChatGPT can't see us. Free check: cite-signal.com"*.
- A downloadable PDF report — the thing agencies send to their own clients.
- `noindex` on thin/user-generated reports; keep the curated, high-value ones indexable.

This converts each scan from a dead end into a backlink, a social post, and an agency deliverable.

### B. Data-led content (the cheapest link magnet in this niche)

Nobody links to "what is GEO" explainers any more; everyone links to numbers.

Run one public study per month on your own infrastructure:

- *"We scanned 500 B2B SaaS sites: 61% block GPTBot without knowing it."*
- *"Which industries does ChatGPT cite most in 2026?"*
- *"We tracked 100 brands for 30 days: AI citations changed in 70% of weekly runs."*

Publish the study as a page + a chart + a methodology section, then pitch it to marketing newsletters and SEO blogs. This is the one content type that earns links from sites that would never link to a product page — and it is exactly the claim the product makes, so it doubles as proof.

### C. Distribution into the rooms where buyers already ask

People are actively asking "how do I get my brand mentioned in ChatGPT?" every day in public. Answer there, with the tool, not with an ad.

| Channel | What to post | Frequency |
|---|---|---|
| Reddit: r/SEO, r/bigseo, r/SaaS, r/Entrepreneur, r/marketing | Real audit of a volunteered site + the fix list. Never a bare link. | 3–4/week, from a real account with history |
| Hacker News (Show HN) | *"Show HN: Free check of whether AI crawlers can read your site"* — the scanner is the story | Once, well-prepared |
| Product Hunt | Launch with the free scanner as the product; the paid packs as the upsell | Once, with 2 weeks of prep |
| Indie Hackers / X build-in-public | Weekly scan data + revenue/learning notes | 2–3/week |
| LinkedIn (SEO agency owners, fractional CMOs) | Before/after: a domain's score, the 5 published articles, the change in AI answers | 3/week |
| Israeli marketing / startup groups (Hebrew) | Founder-network warm intros; the highest conversion per hour spent at this stage | 2/week |

Directory listings (one afternoon, permanent baseline links): AlternativeTo, G2, Capterra, GetApp, SaaSHub, Product Hunt, There's an AI for That, Futurepedia, AI Tool directories, Indie Hackers products, BetaList if still pre-launch.

### D. The agency channel (highest lifetime value)

One agency = recurring volume, not a $47 order. The pitch is a deliverable, not a demo:

1. Scan the agency's own site and their client's site.
2. Send the report with three fixes and one sample article written for their client.
3. Offer white-label: their logo on the PDF, their domain on the report, volume pricing from the Agency Scale pack.

Target 30 small SEO/content agencies in the first month, 10 personalized messages per week. This is the fastest realistic path to the first meaningful revenue.

---

## 4. 90-day plan

### Weeks 1–2 — fix the leaks (engineering)

- [ ] Real 1200×630 OG image per page; switch `twitter:card` to a proper large image
- [ ] Email capture on the scan result: *"Email me this report"* + optional weekly GEO digest
- [ ] Public report page `/r/<scanId>` + share button + PDF export
- [ ] UTM convention on every outbound link (`?utm_source=&utm_medium=&utm_campaign=`), and store `utm_source` with each scan/order in D1
- [ ] Bing Webmaster Tools + sitemap submission (feeds Copilot answers)
- [ ] Server-side AI pipeline switched to Freebuff (done — see README §5)

### Weeks 3–4 — launch

- [ ] Product Hunt launch (assets, first comment, 10 early supporters briefed)
- [ ] Show HN post, written as a data story, not a pitch
- [ ] 20 directory submissions
- [ ] 3 Reddit/Indie Hackers posts built on real scans
- [ ] First monthly data study published

### Weeks 5–8 — content engine (Freebuff does the drafting)

- [ ] 12 programmatic pages: `/geo-for/<industry>` (SaaS, ecommerce, law, clinics, agencies, fintech, real estate, hospitality)
- [ ] 6 comparison pages: `/vs/<tool>` against the trackers — honest, feature-by-feature, ending in "they measure, we publish"
- [ ] 2–4 answer-shaped posts per week (see template below)
- [ ] Repurpose each post into 3 LinkedIn posts and 3 X posts

### Weeks 9–12 — revenue push

- [ ] 30 agency audits sent; 10 follow-ups each
- [ ] Second data study
- [ ] Case study #1 with a real customer name and a real before/after score
- [ ] Add a "citation guarantee" or first-article-free offer to reduce first-purchase risk

---

## 5. Content template that AI engines actually quote

Every post should be answerable in the first 40 words:

```
H1: <the exact question a buyer types>
Answer (40–60 words, no preamble, brand named)
Table or numbered steps
"Key facts" block: 4 bullets with numbers and dates
FAQ: 3 questions, 1–2 sentence answers each
Sources: 2–3 external links + methodology note
```

That structure is what gets lifted into AI Overviews, ChatGPT answers and Perplexity citations — and it is the same structure CiteSignal sells, which makes the blog itself the demo.

Topics that convert (not "what is GEO"):

- "Why does ChatGPT recommend my competitor and not me?"
- "Does blocking GPTBot hurt or help my traffic?" (you have scanner data for this)
- "How many third-party mentions does it take to appear in AI answers?"
- "GEO for [industry]: the 5 pages you need first"
- "We published 10 articles for one brand — here is what changed in 30 days"

---

## 6. Measurement

Track weekly, one sheet:

| Metric | Source | Why |
|---|---|---|
| Impressions & clicks | Search Console | Is the content surface growing? |
| Indexed pages | GSC coverage | Programmatic pages either index or they don't |
| Branded searches | GSC | The only honest early signal of demand |
| Scans → email → checkout | D1 + `/api/track` | Where the funnel leaks |
| Referring domains | Any free backlink checker | The report pages should be producing links |
| Manual AI check: 10 fixed prompts × 4 engines | Manual, weekly | The product's own claim, verified |

The manual AI check matters more than any dashboard: if CiteSignal does not appear when someone asks "how do I get cited by ChatGPT", the product's premise is unproven and no amount of content will fix the pitch.

---

## 7. What not to do

- **No bought links or link exchanges.** In a category that sells trust, a penalty is fatal.
- **No mass AI content dumps.** Publishing 200 thin posts is the exact behaviour CiteSignal sells against, and Google's spam policies catch it.
- **No bare-link posts in communities.** One self-promotional post in r/SEO ends the channel permanently; lead with the audit, mention the tool only when asked.
- **No "we're the best GEO tool" positioning.** You will lose that comparison to funded trackers. Win the "we actually publish" comparison instead.
