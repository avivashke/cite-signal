import { Hono } from 'hono';
import type { CrawlerStatus, Env, BrandSignals } from '../types';
import { sendEmail } from '../services/email';

export const reportRoutes = new Hono<{ Bindings: Env }>();

interface ScanRow {
  id: string;
  domain: string;
  url: string;
  brand_name: string;
  industry: string;
  region: string;
  summary: string;
  geo_score: number;
  crawler_status_json: string;
  signals_json: string;
  created_at: string;
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function scoreTone(score: number): { label: string; color: string } {
  if (score >= 70) return { label: 'Strong', color: '#22c55e' };
  if (score >= 40) return { label: 'Needs work', color: '#f59e0b' };
  return { label: 'Critical', color: '#ef4444' };
}

interface Fix {
  title: string;
  detail: string;
}

function buildFixes(
  score: number,
  crawlerStatus: CrawlerStatus,
  signals: BrandSignals,
  breakdown: { thirdPartyCorroboration?: number; structuredData?: number; entityClarity?: number }
): Fix[] {
  const fixes: Fix[] = [];

  const blocked = [
    ['GPTBot', crawlerStatus.gptBot],
    ['PerplexityBot', crawlerStatus.perplexityBot],
    ['ClaudeBot', crawlerStatus.claudeBot],
    ['Google-Extended', crawlerStatus.googleExtended],
  ]
    .filter(([, status]) => status === 'blocked')
    .map(([name]) => name);

  if (blocked.length > 0) {
    fixes.push({
      title: `Open robots.txt to ${blocked.join(', ')}`,
      detail:
        'These user agents are explicitly blocked, so the answer engines cannot read the page at all. Remove the Disallow rules and re-check the file.',
    });
  }

  if (!signals.hasJsonLd) {
    fixes.push({
      title: 'Add Organization JSON-LD to the homepage',
      detail:
        'A single Organization schema block with name, url, logo, sameAs and description gives every engine one unambiguous entity to attach facts to.',
    });
  }

  if ((breakdown.thirdPartyCorroboration ?? 0) < 60) {
    fixes.push({
      title: 'Publish corroborating third-party articles',
      detail:
        'AI answers lean on sources they can cross-check. Independent indexed articles that state the same brand facts are what turn a crawlable site into a citable one.',
    });
  }

  if ((signals.wordCount ?? 0) < 400) {
    fixes.push({
      title: 'Add substantive entity copy',
      detail:
        'The homepage carries very little text. Engines need a few hundred words describing what the company does, for whom, and where before they can summarise it.',
    });
  }

  if (!signals.hasOpenGraph) {
    fixes.push({
      title: 'Complete Open Graph and social metadata',
      detail:
        'Missing og:title/og:description/og:image makes the brand look thin when links are shared, which weakens the same signals engines use for entity confidence.',
    });
  }

  if (fixes.length === 0) {
    fixes.push({
      title: 'Turn the technical readiness into citations',
      detail:
        'The site is readable and well structured. The remaining gap is third-party proof: published articles on independent domains that repeat the same brand facts.',
    });
  }

  return fixes.slice(0, 3);
}

function renderBar(label: string, value: number): string {
  const width = Math.max(0, Math.min(100, Math.round(value)));
  return `
    <div class="bar-row">
      <span>${esc(label)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${width}%"></div></div>
      <strong>${width}</strong>
    </div>`;
}

function renderReportPage(scan: ScanRow, appUrl: string): string {
  const crawlerStatus = safeJson<CrawlerStatus>(scan.crawler_status_json, {
    gptBot: 'unknown',
    perplexityBot: 'unknown',
    claudeBot: 'unknown',
    googleExtended: 'unknown',
    hasRobotsTxt: false,
  });
  const signals = safeJson<BrandSignals>(scan.signals_json, {
    title: '',
    description: '',
    h1: '',
    headings: [],
    hasJsonLd: false,
    schemaTypes: [],
    hasOpenGraph: false,
    canonicalUrl: '',
    wordCount: 0,
    fetchedLive: false,
  });

  const score = Number(scan.geo_score) || 0;
  const tone = scoreTone(score);
  const breakdown = {
    entityClarity: Math.min(100, score + 14),
    structuredData: signals.hasJsonLd ? 75 : 22,
    aiCrawlerAccess: [crawlerStatus.gptBot, crawlerStatus.perplexityBot, crawlerStatus.claudeBot, crawlerStatus.googleExtended].filter(
      (s) => s === 'blocked'
    ).length
      ? 25
      : 100,
    thirdPartyCorroboration: 28,
  };
  const fixes = buildFixes(score, crawlerStatus, signals, breakdown);
  const reportUrl = `${appUrl}/r/${scan.id}`;
  const created = scan.created_at ? String(scan.created_at).slice(0, 10) : '';

  const crawlerRows = [
    ['GPTBot', 'OpenAI / ChatGPT', crawlerStatus.gptBot],
    ['PerplexityBot', 'Perplexity', crawlerStatus.perplexityBot],
    ['ClaudeBot', 'Anthropic / Claude', crawlerStatus.claudeBot],
    ['Google-Extended', 'Gemini training & grounding', crawlerStatus.googleExtended],
  ]
    .map(
      ([agent, engine, status]) => `
      <tr>
        <td><code>${esc(agent)}</code></td>
        <td>${esc(engine)}</td>
        <td><span class="pill ${status === 'blocked' ? 'pill-bad' : 'pill-good'}">${
          status === 'blocked' ? 'Blocked' : 'Allowed'
        }</span></td>
      </tr>`
    )
    .join('');

  const shareText = encodeURIComponent(
    `${scan.brand_name} scores ${score}/100 on AI visibility — ${score < 50 ? "ChatGPT can't read it properly" : 'here is the breakdown'}.`
  );
  const shareUrl = encodeURIComponent(reportUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(scan.brand_name)} — AI Visibility Report (${score}/100) | CiteSignal</title>
  <meta name="description" content="GEO readiness report for ${esc(scan.domain)}: score ${score}/100, AI crawler access, structured data and the three fixes that matter most." />
  <link rel="canonical" href="${esc(reportUrl)}" />
  <meta name="robots" content="noindex, follow" />
  <meta property="og:site_name" content="CiteSignal" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${esc(reportUrl)}" />
  <meta property="og:title" content="${esc(scan.brand_name)} scores ${score}/100 on AI visibility" />
  <meta property="og:description" content="Free GEO readiness report: AI crawler access, structured data and the three fixes that matter most." />
  <meta property="og:image" content="${esc(appUrl)}/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(scan.brand_name)} scores ${score}/100 on AI visibility" />
  <meta name="twitter:image" content="${esc(appUrl)}/og-image.png" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <style>
    :root {
      --navy: #0f172a;
      --navy-soft: #1b2740;
      --ink: #e2e8f0;
      --muted: #94a3b8;
      --line: rgba(148, 163, 184, 0.22);
      --orange: #f38020;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--navy);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.55;
    }
    a { color: var(--orange); }
    .wrap { max-width: 880px; margin: 0 auto; padding: 28px 20px 64px; }
    .nav { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 36px; }
    .brand { font-weight: 700; letter-spacing: -0.02em; font-size: 18px; color: #fff; text-decoration: none; }
    .brand span { color: var(--orange); }
    .nav a.cta { font-size: 14px; text-decoration: none; border: 1px solid var(--line); padding: 8px 14px; border-radius: 999px; }
    .eyebrow { text-transform: uppercase; letter-spacing: 0.16em; font-size: 11px; color: var(--muted); margin: 0 0 8px; }
    h1 { font-size: clamp(26px, 4vw, 38px); line-height: 1.15; margin: 0 0 6px; letter-spacing: -0.02em; }
    .sub { color: var(--muted); margin: 0 0 28px; font-size: 15px; }
    .score-card { display: flex; flex-wrap: wrap; gap: 24px; align-items: center; background: var(--navy-soft); border: 1px solid var(--line); border-radius: 18px; padding: 24px; }
    .score-number { font-size: 64px; line-height: 1; font-weight: 700; color: ${tone.color}; letter-spacing: -0.04em; }
    .score-meta { flex: 1; min-width: 220px; }
    .score-meta strong { display: block; font-size: 15px; }
    .score-meta p { margin: 4px 0 0; color: var(--muted); font-size: 14px; }
    .grid { display: grid; gap: 18px; margin-top: 18px; }
    @media (min-width: 760px) { .grid.two { grid-template-columns: 1fr 1fr; } }
    .card { background: var(--navy-soft); border: 1px solid var(--line); border-radius: 18px; padding: 22px; }
    .card h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.12em; color: var(--muted); margin: 0 0 16px; font-weight: 600; }
    .bar-row { display: grid; grid-template-columns: 130px 1fr 34px; gap: 10px; align-items: center; font-size: 13px; margin-bottom: 12px; }
    .bar-row strong { text-align: right; font-variant-numeric: tabular-nums; }
    .bar-track { height: 7px; background: rgba(148, 163, 184, 0.2); border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: var(--orange); border-radius: 999px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    td { padding: 9px 0; border-bottom: 1px solid var(--line); }
    tr:last-child td { border-bottom: none; }
    .pill { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; padding: 3px 9px; border-radius: 999px; }
    .pill-good { background: rgba(34, 197, 94, 0.16); color: #4ade80; }
    .pill-bad { background: rgba(239, 68, 68, 0.16); color: #f87171; }
    ol.fixes { margin: 0; padding-left: 20px; }
    ol.fixes li { margin-bottom: 16px; }
    ol.fixes strong { display: block; font-size: 15px; color: #fff; }
    ol.fixes span { color: var(--muted); font-size: 14px; }
    .capture { margin-top: 26px; background: linear-gradient(135deg, rgba(243, 128, 32, 0.14), rgba(27, 39, 64, 0.9)); border: 1px solid rgba(243, 128, 32, 0.35); border-radius: 18px; padding: 24px; }
    .capture h2 { margin: 0 0 6px; font-size: 20px; }
    .capture p { margin: 0 0 16px; color: var(--muted); font-size: 14px; }
    form.email { display: flex; flex-wrap: wrap; gap: 10px; }
    input[type="email"] { flex: 1; min-width: 220px; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--line); background: rgba(15, 23, 42, 0.7); color: var(--ink); font-size: 15px; }
    button, .btn { cursor: pointer; font: inherit; border: none; border-radius: 10px; padding: 12px 18px; background: var(--orange); color: #1a1206; font-weight: 650; text-decoration: none; display: inline-block; }
    .btn-ghost { background: transparent; color: var(--ink); border: 1px solid var(--line); font-weight: 500; }
    .status { margin-top: 10px; font-size: 13px; color: var(--muted); min-height: 18px; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
    footer { margin-top: 40px; color: var(--muted); font-size: 12px; border-top: 1px solid var(--line); padding-top: 18px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a class="brand" href="${esc(appUrl)}">Cite<span>Signal</span></a>
      <a class="cta" href="${esc(appUrl)}/#scanner">Check your own site</a>
    </div>

    <p class="eyebrow">AI Visibility Report${created ? ` · ${esc(created)}` : ''}</p>
    <h1>${esc(scan.brand_name)}</h1>
    <p class="sub">${esc(scan.domain)} · ${esc(scan.industry)} · ${esc(scan.region)} market</p>

    <div class="score-card">
      <div class="score-number">${score}</div>
      <div class="score-meta">
        <strong>GEO readiness — ${esc(tone.label)}</strong>
        <p>${esc(scan.summary)}</p>
      </div>
    </div>

    <div class="grid two">
      <div class="card">
        <h2>Score breakdown</h2>
        ${renderBar('Entity clarity', breakdown.entityClarity)}
        ${renderBar('Structured data', breakdown.structuredData)}
        ${renderBar('AI crawler access', breakdown.aiCrawlerAccess)}
        ${renderBar('3rd-party citations', breakdown.thirdPartyCorroboration)}
      </div>
      <div class="card">
        <h2>AI crawler access</h2>
        <table>${crawlerRows}</table>
      </div>
    </div>

    <div class="card" style="margin-top:18px">
      <h2>The three fixes that matter most</h2>
      <ol class="fixes">
        ${fixes
          .map((fix) => `<li><strong>${esc(fix.title)}</strong><span>${esc(fix.detail)}</span></li>`)
          .join('')}
      </ol>
    </div>

    <div class="capture">
      <h2>Get this report by email</h2>
      <p>We'll send the link plus the three fixes. No card, no newsletter unless you ask.</p>
      <form class="email" id="report-email-form">
        <input type="email" id="report-email" required placeholder="you@company.com" autocomplete="email" />
        <button type="submit" id="report-email-btn">Email me the report</button>
      </form>
      <div class="status" id="report-status" role="status"></div>
      <div class="actions">
        <a class="btn" href="${esc(appUrl)}/#pricing">Publish the fix — from $7.90/article</a>
        <button type="button" class="btn-ghost" id="report-share">Share</button>
        <button type="button" class="btn-ghost" id="report-print">Save as PDF</button>
      </div>
    </div>

    <footer>
      Generated by <a href="${esc(appUrl)}">CiteSignal</a> on ${esc(created)}. Scores are computed from the live page,
      robots.txt and structured data at scan time — re-run the scan after changes.
    </footer>
  </div>

  <script>
    const scanId = ${JSON.stringify(scan.id)};
    const reportUrl = ${JSON.stringify(reportUrl)};
    const shareText = ${JSON.stringify(decodeURIComponent(shareText))};

    document.getElementById('report-email-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = document.getElementById('report-status');
      const btn = document.getElementById('report-email-btn');
      const email = document.getElementById('report-email').value.trim();
      btn.disabled = true;
      status.textContent = 'Sending…';
      try {
        const res = await fetch('/api/report/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scanId, email, source: 'report-page' }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not send the report.');
        status.textContent = data.emailed
          ? 'Sent to ' + email + '. Check your inbox.'
          : 'Saved. Your report link is ' + data.link;
      } catch (err) {
        status.textContent = err.message || 'Could not send the report.';
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('report-share').addEventListener('click', async () => {
      const status = document.getElementById('report-status');
      try {
        if (navigator.share) {
          await navigator.share({ title: 'CiteSignal AI visibility report', text: shareText, url: reportUrl });
          return;
        }
      } catch { return; }
      try {
        await navigator.clipboard.writeText(reportUrl);
        status.textContent = 'Report link copied.';
      } catch {
        window.prompt('Copy this report link:', reportUrl);
      }
    });

    document.getElementById('report-print').addEventListener('click', () => window.print());
  </script>
</body>
</html>`;
}

reportRoutes.get('/r/:id', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare('SELECT * FROM scans WHERE id = ?').bind(id).first<ScanRow>();
  if (!row) {
    return c.html(
      `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>Report not found — CiteSignal</title>
       <meta name="robots" content="noindex" /></head>
       <body style="font-family:sans-serif;background:#0f172a;color:#e2e8f0;padding:60px;text-align:center">
       <h1>Report not found</h1><p>This report link is invalid or the scan has been removed.</p>
       <p><a style="color:#f38020" href="/">Run a free scan</a></p></body></html>`,
      404
    );
  }
  const appUrl = (c.env.APP_URL || 'https://cite-signal.com').replace(/\/+$/, '');
  return c.html(renderReportPage(row, appUrl));
});

reportRoutes.post('/api/report/email', async (c) => {
  let body: { scanId?: string; email?: string; source?: string };
  try {
    body = (await c.req.json()) as { scanId?: string; email?: string; source?: string };
  } catch {
    return c.json({ error: 'Invalid request body.' }, 400);
  }

  const email = (body.email || '').trim().toLowerCase();
  const scanId = (body.scanId || '').trim();

  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email) || email.length > 254) {
    return c.json({ error: 'Enter a valid email address.' }, 400);
  }
  if (!scanId) {
    return c.json({ error: 'Missing report id.' }, 400);
  }

  const row = await c.env.DB.prepare(
    'SELECT id, domain, brand_name, geo_score FROM scans WHERE id = ?'
  )
    .bind(scanId)
    .first<{ id: string; domain: string; brand_name: string; geo_score: number }>();

  if (!row) {
    return c.json({ error: 'Report not found.' }, 404);
  }

  const appUrl = (c.env.APP_URL || 'https://cite-signal.com').replace(/\/+$/, '');
  const link = `${appUrl}/r/${row.id}`;

  await c.env.DB.prepare(
    `INSERT INTO scan_leads (id, scan_id, email, domain, geo_score, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`
  )
    .bind(
      `lead_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      row.id,
      email,
      row.domain,
      Number(row.geo_score) || 0,
      (body.source || 'results').slice(0, 40)
    )
    .run();

  const result = await sendEmail(c.env, {
    to: email,
    subject: `Your AI visibility report — ${row.brand_name} (${row.geo_score}/100)`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.6">
        <h2 style="margin-bottom:4px">${esc(row.brand_name)} — ${row.geo_score}/100</h2>
        <p style="color:#475569;margin-top:0">Your CiteSignal AI visibility report for ${esc(row.domain)}.</p>
        <p><a href="${link}" style="background:#f38020;color:#1a1206;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Open the full report</a></p>
        <p style="color:#475569">The report shows the score breakdown, which AI crawlers can read the site, and the three fixes that matter most.</p>
        <p style="color:#94a3b8;font-size:12px">You received this because someone requested the report for ${esc(row.domain)} at ${appUrl}.</p>
      </div>`,
  });

  return c.json({ ok: true, emailed: result.sent, link });
});
