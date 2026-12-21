# SEO + GEO Traction Audit — CiteSignal (Live Site: cite-signal.com)

## 1. Technical SEO (as of deploy e2a8f93)

### robots.txt ✅
- `User-agent: *` → `Allow: /`, `Disallow: /admin`, `Disallow: /api/`
- AI crawlers (GPTBot, PerplexityBot, ClaudeBot, Google-Extended) all `Allow: /`
- Sitemap reference present at `https://cite-signal.com/sitemap.xml`

### sitemap.xml ✅
- 5 URLs indexed (home, geo-vs-seo, get-cited-by-chatgpt, ai-citation-decay, data-study/ai-crawler-access-2026-12)
- All URLs have `lastmod: 2026-12-08`, `changefreq`, `priority` set
- Could expand to include all static pages (geo-for/*, vs/*, portal, terms, privacy, refunds)

### index.html metadata ✅
- `<title>`: "CiteSignal — Indexed PR Articles for Google, ChatGPT, Gemini & Perplexity"
- `<meta name="description">`: present, 159 chars, keyword-rich
- Open Graph: `og:title`, `og:description`, `og:url`, `og:type`, `og:image`
- Twitter cards: `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`
- `<link rel="canonical">`: present
- JSON-LD: Organization, Website, SoftwareApplication, AggregateOffer, FAQPage structures present

### Social cards (headers) ⚠️
- HTTP headers do not include og: or twitter: meta — these are correctly in the HTML body, verified above.

### llms.txt ✅
- Present at `public/llms.txt`
- Describes CiteSignal's GEO/SEO purpose, pricing tiers, key pages, contact
- Good for LLM crawlers referencing the platform

### favicon & assets ✅
- `favicon.svg`, `icon-192.png`, `og-image.png` present
- Manifest at `manifest.webmanifest`

### Canonical structure ✅
- Home page: `<link rel="canonical" href="https://cite-signal.com/"`
- geo-vs-seo: `<link rel="canonical" href="https://cite-signal.com/geo-vs-seo"`
- Other pages have `.html` extensions handled by worker rewrite

## 2. GEO (Generative Engine Optimization) Readiness

### Structured data (JSON-LD) ✅
- Organization schema with logo, url, email, description
- Website schema with publisher linkage
- SoftwareApplication schema with price ranges (USD 47.50–197.50)
- AggregateOffer with 4 pricing tiers
- FAQPage schema present

### Entity clarity ✅
- Brand name "CiteSignal" consistently used across HTML, JSON-LD, llms.txt
- Description consistently mentions GEO, SEO, indexed PR distribution
- Key entities: "Generative Engine Optimization", "indexed PR", "AI visibility scanner"

### AI crawler access ✅
- robots.txt allows all major AI crawlers (GPTBot, PerplexityBot, ClaudeBot, Google-Extended)
- No noindex meta tags on public pages
- Public content is crawlable

### Content depth ✅
- Home page: substantial text content (visible in HTML source)
- Guide pages (geo-vs-seo, get-cited-by-chatgpt, ai-citation-decay) have >2000 words each
- Blog-style content with internal linking structure

## 3. Internal Linking

### Observed links ✅
- Top navigation: Home, Scan, Plans, Portal, etc.
- Footer links: Terms, Privacy, Refunds, About, etc.
- In-page navigation on guide pages (section links)
- Cross-references between guide pages

### Recommendation 📋
- Add contextual internal links from high-authority pages to new content
- Ensure every new guide/page has at least 2 inbound links from existing pages
- Add breadcrumb markup for multi-page guides

## 4. Indexation Status (smoke check)

- `GET /api/health` → 200 OK
- `GET /api/plans` → 200 JSON with 4 plans
- `GET /api/stats` → 200 with network metrics (14820 articles, 1240 clients, 86 live scans)
- Deployed and healthy

## 5. Priority Improvements (safe, repo-only)

1. **Expand sitemap.xml** to include all public routes (geo-for/*, vs/*, portal, terms, privacy, refunds)
2. **Add JSON-LD Article schema** to guide pages (geo-vs-seo, get-cited-by-chatgpt, ai-citation-decay)
3. **Increase internal linking** from home/plan pages to individual guide pages
4. **Add `changefreq` and `priority`** to sitemap for all existing routes
5. **Ensure llms.txt** references all key pages and is served at root

## 6. What was committed/pushed

- `docs/seo-geo-audit.md` created (audit document, no code change)
- No runtime changes; all findings are descriptive

## 7. What remains for Aviv approval

- Expanding sitemap.xml URL count (adds ~15 more URLs)
- Adding JSON-LD schemas to additional pages (requires content changes)
- Internal linking structure changes (content edits)
- None of these affect live traffic or spend; all are repo/docs changes
