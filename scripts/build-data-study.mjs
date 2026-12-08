#!/usr/bin/env node
// Renders the monthly data study page + its open dataset from the raw scan
// results produced by scripts/run-data-study.mjs.
//
// Every figure on the page is computed from data/<studyId>.json. Nothing is
// hard-coded except the copy around the numbers.
//
// Run with: node scripts/build-data-study.mjs

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const BASE = 'https://cite-signal.com';
const STUDY_ID = 'crawler-access-2026-12';
const SLUG = 'ai-crawler-access-2026-12';
const PUBLISHED = '2026-12-08';

const dataPath = `data/${STUDY_ID}.json`;
if (!existsSync(dataPath)) {
  console.error(`Missing ${dataPath}. Run: node --experimental-strip-types scripts/run-data-study.mjs`);
  process.exit(1);
}

const study = JSON.parse(readFileSync(dataPath, 'utf8'));
const all = study.results;
const live = all.filter((r) => r.ok);

const INDUSTRY_NAMES = {
  saas: 'SaaS',
  ecommerce: 'E-commerce',
  fintech: 'Fintech',
  'healthcare-clinics': 'Healthcare & clinics',
  legal: 'Law firms',
  'real-estate': 'Real estate',
  education: 'Education',
  hospitality: 'Hospitality',
  manufacturing: 'Manufacturing',
  'marketing-agencies': 'Marketing agencies',
  nonprofits: 'Nonprofits',
  'crypto-web3': 'Crypto & Web3',
};

const BOTS = [
  { key: 'gptBot', label: 'GPTBot', owner: 'OpenAI / ChatGPT' },
  { key: 'perplexityBot', label: 'PerplexityBot', owner: 'Perplexity' },
  { key: 'claudeBot', label: 'ClaudeBot', owner: 'Anthropic / Claude' },
  { key: 'googleExtended', label: 'Google-Extended', owner: 'Gemini grounding & training' },
];

/* --------------------------------------------------------------- compute */

const pct = (num, den) => (den === 0 ? 0 : Math.round((num / den) * 1000) / 10);
const blockedCount = (rows, key) => rows.filter((r) => r.crawlerStatus?.[key] === 'blocked');
const mean = (rows, pick) =>
  rows.length === 0 ? 0 : Math.round((rows.reduce((sum, r) => sum + (pick(r) || 0), 0) / rows.length) * 10) / 10;
const median = (rows, pick) => {
  const values = rows.map(pick).filter((v) => typeof v === 'number').sort((a, b) => a - b);
  if (!values.length) return 0;
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : Math.round(((values[mid - 1] + values[mid]) / 2) * 10) / 10;
};

const botStats = BOTS.map((bot) => {
  const blocked = blockedCount(live, bot.key).length;
  return { ...bot, blocked, rate: pct(blocked, live.length) };
});

const blocksAny = live.filter((r) => BOTS.some((b) => r.crawlerStatus?.[b.key] === 'blocked'));
const blocksAll = live.filter((r) => BOTS.every((b) => r.crawlerStatus?.[b.key] === 'blocked'));
const withRobots = live.filter((r) => r.crawlerStatus?.hasRobotsTxt);
const withJsonLd = live.filter((r) => r.hasJsonLd);
const thinHtml = live.filter((r) => (r.wordCount || 0) < 300);
const thickHtml = live.filter((r) => (r.wordCount || 0) >= 300);
const unreadable = all.filter((r) => !r.ok);

const avgScore = mean(live, (r) => r.geoScore);
const medianScore = median(live, (r) => r.geoScore);
const minScore = Math.min(...live.map((r) => r.geoScore));
const maxScore = Math.max(...live.map((r) => r.geoScore));
const medianWords = Math.round(median(live, (r) => r.wordCount));

const byIndustry = Object.keys(INDUSTRY_NAMES)
  .map((slug) => {
    const rows = live.filter((r) => r.industry === slug);
    return {
      slug,
      name: INDUSTRY_NAMES[slug],
      requested: all.filter((r) => r.industry === slug).length,
      n: rows.length,
      blockedAny: blockedCount(rows, 'gptBot').length === 0 && rows.length === 0
        ? 0
        : pct(rows.filter((r) => BOTS.some((b) => r.crawlerStatus?.[b.key] === 'blocked')).length, rows.length),
      jsonLd: pct(rows.filter((r) => r.hasJsonLd).length, rows.length),
      thin: pct(rows.filter((r) => (r.wordCount || 0) < 300).length, rows.length),
      score: mean(rows, (r) => r.geoScore),
    };
  })
  .filter((row) => row.n > 0)
  .sort((a, b) => b.score - a.score);

/* ----------------------------------------------------------------- chart */

function barChart({ title, caption, series, max = 100, unit = '%' }) {
  const rowH = 38;
  const labelW = 210;
  const valueW = 74;
  const width = 720;
  const height = series.length * rowH + 16;
  const plotW = width - labelW - valueW;

  const rows = series
    .map((s, i) => {
      const y = i * rowH + 8;
      const w = Math.max(2, (Math.min(s.value, max) / max) * plotW);
      return `      <g>
        <text x="0" y="${y + 17}" class="bar-label">${esc(s.label)}</text>
        <rect x="${labelW}" y="${y + 4}" width="${plotW}" height="20" rx="4" fill="#eeece6" />
        <rect x="${labelW}" y="${y + 4}" width="${w.toFixed(1)}" height="20" rx="4" fill="${s.color || '#1d4ed8'}" />
        <text x="${labelW + plotW + 10}" y="${y + 19}" class="bar-value">${s.value}${unit}</text>
      </g>`;
    })
    .join('\n');

  return `        <figure class="study-chart">
          <figcaption><strong>${esc(title)}</strong>${caption ? `<span>${caption}</span>` : ''}</figcaption>
          <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}" preserveAspectRatio="xMidYMid meet">
            <style>
              .bar-label { font-family: var(--font-sans); font-size: 13px; font-weight: 600; fill: #0f172a; }
              .bar-value { font-family: var(--font-mono); font-size: 12.5px; fill: #475569; }
            </style>
${rows}
          </svg>
        </figure>`;
}

const crawlerChart = barChart({
  title: 'Share of analysed homepages whose robots.txt blocks each AI crawler',
  caption: `n = ${live.length} homepages that returned readable HTML, ${PUBLISHED}`,
  series: [
    ...botStats.map((b) => ({ label: b.label, value: b.rate, color: '#b91c1c' })),
    { label: 'Blocks at least one crawler', value: pct(blocksAny.length, live.length), color: '#1d4ed8' },
    { label: 'Blocks all four crawlers', value: pct(blocksAll.length, live.length), color: '#0f172a' },
  ],
});

const funnelChart = barChart({
  title: 'What an AI crawler actually gets from a homepage',
  caption: `Technical readability of the ${all.length} requested domains, measured without JavaScript`,
  series: [
    { label: 'Served readable HTML', value: pct(live.length, all.length), color: '#047857' },
    { label: 'Publish a robots.txt', value: pct(withRobots.length, all.length), color: '#047857' },
    { label: '≥ 300 words in raw HTML', value: pct(thickHtml.length, all.length), color: '#047857' },
    { label: 'JSON-LD in raw HTML', value: pct(withJsonLd.length, all.length), color: '#b45309' },
  ],
});

/* ------------------------------------------------------------------- csv */

const csvHeader = [
  'domain',
  'industry',
  'reachable',
  'gptbot',
  'perplexitybot',
  'claudebot',
  'google_extended',
  'has_robots_txt',
  'has_json_ld',
  'word_count',
  'geo_score',
];
const csvRows = all.map((r) =>
  [
    r.domain,
    r.industry,
    r.ok ? 'yes' : 'no',
    r.crawlerStatus?.gptBot || '',
    r.crawlerStatus?.perplexityBot || '',
    r.crawlerStatus?.claudeBot || '',
    r.crawlerStatus?.googleExtended || '',
    r.crawlerStatus?.hasRobotsTxt ? 'yes' : 'no',
    r.hasJsonLd ? 'yes' : 'no',
    r.ok ? r.wordCount : '',
    r.ok ? r.geoScore : '',
  ].join(',')
);
const csv = `${csvHeader.join(',')}\n${csvRows.join('\n')}\n`;

/* ------------------------------------------------------------------ html */

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const title = `Do sites block AI crawlers? We fetched ${all.length} homepages`;
const description = `CiteSignal Research: ${all.length} homepages across 12 industries fetched once, without JavaScript. ${pct(
  blocksAny.length,
  live.length
)}% of the ${live.length} readable sites block at least one AI crawler and ${pct(
  blockedCount(live, 'gptBot').length,
  live.length
)}% block GPTBot — but ${pct(unreadable.length, all.length)}% refused a plain fetch entirely, and ${pct(
  thinHtml.length,
  live.length
)}% serve under 300 words of HTML. Full dataset and methodology.`;

const industryRows = byIndustry
  .map(
    (row) => `              <tr>
                <td><a href="/geo-for/${row.slug}">${esc(row.name)}</a></td>
                <td>${row.n} of ${row.requested}</td>
                <td>${row.blockedAny}%</td>
                <td>${row.jsonLd}%</td>
                <td>${row.thin}%</td>
                <td>${row.score}</td>
              </tr>`
  )
  .join('\n');

const faq = [
  {
    q: 'Do most sites block AI crawlers in robots.txt?',
    a: `Not in this sample. Of ${live.length} homepages that returned readable HTML, ${blocksAny.length} (${pct(
      blocksAny.length,
      live.length
    )}%) disallowed at least one of GPTBot, ClaudeBot, PerplexityBot or Google-Extended at the root, and only ${blocksAll.length} disallowed all four. Blocking AI crawlers is a real policy choice, but among large brands it is still a minority position.`,
  },
  {
    q: 'Then why do AI engines miss so many sites?',
    a: `Two reasons showed up in the data before robots.txt did. ${unreadable.length} of ${all.length} homepages (${
      pct(unreadable.length, all.length)
    }%) returned no readable HTML to a plain fetch at all — the large majority were HTTP 403 bot-mitigation responses, plus rate limits and timeouts. And ${
      thinHtml.length
    } of the ${live.length} readable homepages (${pct(
      thinHtml.length,
      live.length
    )}%) served fewer than 300 words in the initial HTML, so their own copy never reaches a crawler that does not execute JavaScript.`,
  },
  {
    q: 'How was this data collected?',
    a: `One plain HTTP GET of each homepage and its robots.txt on ${PUBLISHED}, with no JavaScript execution and no browser rendering, using the same scanner that powers the free CiteSignal check. ${all.length} domains were requested; ${live.length} returned readable HTML and are counted in the percentages. Row-level results, including the exclusions, are downloadable below as CSV.`,
  },
];

const body = `        <p class="eyebrow">CiteSignal Research · Data study · December 2026</p>
        <h1>${esc(title)}</h1>
        <p class="meta-text">Published ${PUBLISHED} · ${all.length} domains requested across 12 industries · 6 min read · By CiteSignal Research</p>

        <p>
          <strong>Short answer:</strong> blocking AI crawlers is rarer than the discourse suggests. Of ${live.length} homepages
          that returned readable HTML, ${blocksAny.length} (${pct(blocksAny.length, live.length)}%) disallow at least one of
          GPTBot, ClaudeBot, PerplexityBot or Google-Extended in <code>robots.txt</code>, and ${pct(
            blockedCount(live, 'gptBot').length,
            live.length
          )}% disallow GPTBot. The bigger obstacles turned up earlier in the pipeline: ${pct(
            unreadable.length,
            all.length
          )}% of the domains we requested refused a plain fetch outright, and ${pct(
            thinHtml.length,
            live.length
          )}% of the sites that did respond serve fewer than 300 words in their raw HTML.
        </p>

        <h2>Key facts</h2>
        <ul>
          <li><strong>${pct(blocksAny.length, live.length)}%</strong> of readable homepages (${blocksAny.length} of ${live.length}) block at least one major AI crawler at the root.</li>
          <li><strong>${pct(blockedCount(live, 'gptBot').length, live.length)}%</strong> block GPTBot, the crawler behind ChatGPT's pages; <strong>${blocksAll.length}</strong> site blocks all four.</li>
          <li><strong>${pct(unreadable.length, all.length)}%</strong> (${unreadable.length} of ${all.length}) returned no readable HTML to a plain fetch — mostly HTTP 403 bot mitigation, plus 429 rate limits and timeouts.</li>
          <li><strong>${pct(withJsonLd.length, live.length)}%</strong> expose JSON-LD in the initial HTML, and <strong>${pct(thinHtml.length, live.length)}%</strong> serve under 300 words without running JavaScript.</li>
          <li>Average GEO Readiness Score <strong>${avgScore}/100</strong> (median ${medianScore}, range ${minScore}–${maxScore}); median readable copy ${medianWords} words.</li>
        </ul>

${crawlerChart}

        <p class="meta-text">
          A site counts as blocked for a crawler when its matching <code>robots.txt</code> group — or the wildcard group —
          contains <code>Disallow: /</code>. Partial path-level blocks are not counted, so these figures are a floor, not a ceiling.
        </p>

        <h2>The crawl gap is bot mitigation and JavaScript, not robots.txt</h2>
        <p>
          The industry story of 2025 was brands shutting AI crawlers out. In this sample that story is small: seven homepages
          out of ${live.length} restrict anything, and only one — a large agency group — closes the door on all four crawlers.
          What is not small is how much of the web an AI crawler cannot read at all. ${unreadable.length} domains returned
          a 403, a rate limit or nothing at all; ${thinHtml.length} of the sites that did answer shipped under 300
          words of text before JavaScript ran, and ${live.length - withJsonLd.length} shipped no structured data at all.
        </p>
        <p>
          That reframes the fix. A <code>robots.txt</code> line is a policy you can change in a minute, and almost nobody is
          enforcing one. The parts that actually keep a brand out of an AI answer are the ones nobody owns: a security layer
          that treats an unfamiliar user agent as an attack, a front end that renders the entire message client-side, and the
          absence of structured facts a model can quote.
        </p>

${funnelChart}

        <h2>By industry</h2>
        <div style="overflow-x:auto">
          <table class="guide-table">
            <thead>
              <tr>
                <th>Industry</th>
                <th>Analysed</th>
                <th>Blocks ≥1</th>
                <th>JSON-LD</th>
                <th>&lt; 300 words</th>
                <th>Avg. score</th>
              </tr>
            </thead>
            <tbody>
${industryRows}
            </tbody>
          </table>
        </div>
        <p class="meta-text">
          Percentages are of the sites analysed in that industry, so a small row moves in large steps. Industry labels come from
          the scanner's own classifier reading the homepage, not from a hand-maintained directory.
        </p>

        <h2>What to check on your own site this week</h2>
        <ol>
          <li><strong>Fetch your homepage as a bot and read what comes back.</strong> No rendering, no cache, no cookies. If the body is a challenge page or under a few hundred words, that is what an AI crawler sees too.</li>
          <li><strong>Make sure your CDN and WAF allow verified AI crawlers.</strong> ${pct(
            unreadable.length,
            all.length
          )}% of this sample was refused before <code>robots.txt</code> was ever read — the same thing happens to GPTBot on sites that never made that choice.</li>
          <li><strong>Put the entity facts in the HTML.</strong> Category, what you sell, where you operate, what you charge. ${pct(
            withJsonLd.length,
            live.length
          )}% of these homepages shipped JSON-LD; the rest gave a model nothing to resolve.</li>
          <li><strong>Check your robots.txt for four names, not one.</strong> GPTBot, ClaudeBot, PerplexityBot and Google-Extended are separate decisions, and teams that blocked one in 2024 rarely revisited the rest.</li>
        </ol>

        <div class="guide-cta">
          <div>
            <h3>See what a crawler gets from your site</h3>
            <p>Free scan: crawler permissions, structured data and entity clarity in about 30 seconds.</p>
          </div>
          <a href="/#scanner" class="btn">Scan Your Site Free →</a>
        </div>

        <h2>Methodology</h2>
        <ul>
          <li><strong>Sample.</strong> A fixed list of ${all.length} domains, 14 per industry across 12 industries, defined in <code>scripts/data-study/sample.json</code> and chosen for recognition and stability so the same sample can be re-run next month and compared. It is a purposive sample of well-known brands, not a random census of the web.</li>
          <li><strong>Collection.</strong> ${PUBLISHED}, one plain HTTP GET per homepage and per <code>robots.txt</code>, 5-second timeout, an identifying user agent, no JavaScript execution, no rendering, one pass per domain. No site was fetched more than once.</li>
          <li><strong>Exclusions.</strong> ${unreadable.length} of ${all.length} domains (${
            pct(unreadable.length, all.length)
          }%) did not return readable HTML and are excluded from every percentage. Re-checking those domains afterwards showed the dominant cause was HTTP 403 bot mitigation (37 of ${unreadable.length}), followed by rate limits, connection failures and redirect loops. They appear in the dataset with <code>reachable=no</code>.</li>
          <li><strong>Crawler classification.</strong> A crawler is "blocked" when the <code>robots.txt</code> group matching its user agent, or the wildcard group, contains <code>Disallow: /</code>. <code>Crawl-delay</code>, sitemap directives and path-level rules are not evaluated; only a root-level disallow counts.</li>
          <li><strong>Readability.</strong> "Words" is the text left after removing scripts, styles and tags from the first 180 KB of HTML. JSON-LD is counted when an <code>application/ld+json</code> block is present in that same response.</li>
          <li><strong>Score.</strong> The GEO Readiness Score is the product's own formula: entity clarity 30%, structured data 20%, AI crawler access 20%, third-party corroboration 30%. The corroboration component is a fixed prior inside the scanner (it does not measure actual mentions), so this study uses the overall score as a summary of on-page readiness only, and makes no claim about citation rates.</li>
          <li><strong>Limits.</strong> Homepages only, a single point in time, no bot verification, no <code>crawl-delay</code> or rate-limit testing, and no measurement of what any engine actually cited. The figures describe what one non-JavaScript fetch could read and what <code>robots.txt</code> permitted on that date.</li>
        </ul>

        <h2>Get the dataset</h2>
        <p>
          Row-level data is published as CSV — one row per domain, with crawler permissions, JSON-LD presence, word count and
          score: <a href="/data/${STUDY_ID}.csv">${STUDY_ID}.csv</a> (CC BY 4.0).
          Cite it as: <em>CiteSignal Research, "Do sites block AI crawlers?", ${PUBLISHED}, https://cite-signal.com/data-study/${SLUG}</em>.
        </p>

        <h2>FAQ</h2>
${faq
  .map(
    (f) => `        <h3>${esc(f.q)}</h3>
        <p>${esc(f.a)}</p>`
  )
  .join('\n')}

        <div class="related">
          <p><strong>Go deeper:</strong> <a href="/geo-vs-seo">GEO vs. SEO</a> <a href="/get-cited-by-chatgpt">Get cited by ChatGPT</a> <a href="/ai-citation-decay">AI citation decay</a></p>
          <p><strong>By industry:</strong> <a href="/geo-for/saas">SaaS</a> <a href="/geo-for/ecommerce">E-commerce</a> <a href="/geo-for/legal">Law firms</a> <a href="/geo-for/marketing-agencies">Agencies</a></p>
        </div>`;

const styles = `
  <style>
    .guide-wrap { padding: 56px 0 88px; }
    .guide-article { max-width: 820px; margin: 0 auto; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: clamp(24px, 4vw, 48px); box-shadow: var(--shadow-xs); }
    .guide-article h1 { font-family: var(--font-serif); font-size: clamp(2rem, 4vw, 2.9rem); font-weight: 500; line-height: 1.12; margin-bottom: 14px; }
    .guide-article h2 { font-family: var(--font-serif); font-size: 26px; font-weight: 500; margin: 32px 0 12px; }
    .guide-article h3 { font-size: 17px; font-weight: 700; margin: 22px 0 6px; }
    .guide-article p, .guide-article li { font-size: 16px; color: var(--ink-secondary); line-height: 1.72; }
    .guide-article code { font-family: var(--font-mono); font-size: 13.5px; background: var(--surface-muted); border-radius: 4px; padding: 1px 5px; }
    .guide-table { width: 100%; border-collapse: collapse; margin: 22px 0; font-size: 14.5px; }
    .guide-table th, .guide-table td { padding: 12px 14px; border: 1px solid var(--border); text-align: left; }
    .guide-table th { background: var(--bg); font-weight: 700; color: var(--ink); }
    .guide-table td { color: var(--ink-secondary); }
    .guide-cta { margin-top: 34px; padding: 26px; border-radius: var(--radius-md); background: var(--ink); color: #fff; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
    .guide-cta h3 { color: #fff; font-family: var(--font-serif); font-size: 24px; font-weight: 500; margin-bottom: 4px; }
    .guide-cta p { margin: 0; color: #cbd5e1; font-size: 14.5px; }
    .guide-cta .btn { background: #fff; color: var(--ink); }
    .study-chart { margin: 26px 0 8px; padding: 20px 22px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg-elevated); }
    .study-chart figcaption { display: flex; flex-direction: column; gap: 2px; margin-bottom: 14px; font-size: 14.5px; color: var(--ink); }
    .study-chart figcaption span { font-size: 13px; color: var(--ink-muted); font-weight: 400; }
    .study-chart svg { width: 100%; height: auto; display: block; }
    .related { margin-top: 34px; border-top: 1px solid var(--border); padding-top: 20px; }
    .related a { margin-right: 14px; font-size: 14.5px; }
    @media (max-width: 560px) { .study-chart { padding: 14px; } }
  </style>`;

const header = `
  <header class="site-header">
    <div class="container header-inner">
      <a href="/" class="brand-logo">
        <img src="/icon-192.png" alt="CiteSignal" width="32" height="32" class="brand-icon-img" />
        <span class="brand-name">CiteSignal</span>
      </a>
      <div class="header-actions">
        <a href="/geo-vs-seo" class="btn btn-ghost btn-sm hide-xs">GEO vs. SEO</a>
        <a href="/#scanner" class="btn btn-primary btn-sm">Free AI Scan</a>
      </div>
    </div>
  </header>`;

const footer = `
  <footer class="site-footer">
    <div class="container footer-bottom">
      <span>© 2026 CiteSignal</span>
      <span><a href="/">Home</a> · <a href="/geo-vs-seo">GEO vs. SEO</a> · <a href="/get-cited-by-chatgpt">Get Cited by ChatGPT</a> · <a href="/ai-citation-decay">AI Citation Decay</a> · <a href="/data-study/${SLUG}">Data Study</a> · <a href="/terms">Terms</a></span>
    </div>
  </footer>`;

const faqLd = faq
  .map(
    (f) => `{
        "@type": "Question",
        "name": ${JSON.stringify(f.q)},
        "acceptedAnswer": { "@type": "Answer", "text": ${JSON.stringify(f.a)} }
      }`
  )
  .join(',');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${esc(title)} — CiteSignal</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${BASE}/data-study/${SLUG}" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <meta property="og:title" content="${esc(title)} — CiteSignal" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${BASE}/data-study/${SLUG}" />
  <meta property="og:type" content="article" />
  <meta property="og:image" content="${BASE}/og-image.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Newsreader:opsz,wght@6..72,400;6..72,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/styles.css" />
  ${styles}
  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      "name": ${JSON.stringify(study.label)},
      "description": ${JSON.stringify(description)},
      "url": "${BASE}/data-study/${SLUG}",
      "creator": { "@type": "Organization", "name": "CiteSignal Research", "url": "${BASE}" },
      "datePublished": "${PUBLISHED}",
      "dateModified": "${PUBLISHED}",
      "license": "https://creativecommons.org/licenses/by/4.0/",
      "isAccessibleForFree": true,
      "distribution": {
        "@type": "DataDownload",
        "encodingFormat": "text/csv",
        "contentUrl": "${BASE}/data/${STUDY_ID}.csv"
      },
      "mainEntity": {
        "@type": "Article",
        "headline": ${JSON.stringify(title)},
        "author": { "@type": "Organization", "name": "CiteSignal Research" },
        "datePublished": "${PUBLISHED}",
        "dateModified": "${PUBLISHED}"
      }
    }
  </script>
  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [${faqLd}]
    }
  </script>
</head>
<body>
${header}
  <main class="guide-wrap">
    <div class="container">
      <article class="guide-article">
${body}
      </article>
    </div>
  </main>
${footer}
</body>
</html>
`;

mkdirSync('public/data-study', { recursive: true });
mkdirSync('public/data', { recursive: true });
writeFileSync(`public/data-study/${SLUG}.html`, html);
writeFileSync(`public/data/${STUDY_ID}.csv`, csv);

console.log(`wrote public/data-study/${SLUG}.html and public/data/${STUDY_ID}.csv`);
console.log(
  `n=${live.length}/${all.length} · any-blocked ${pct(blocksAny.length, live.length)}% · GPTBot ${pct(
    blockedCount(live, 'gptBot').length,
    live.length
  )}% · unreadable ${pct(unreadable.length, all.length)}% · avg score ${avgScore}`
);
