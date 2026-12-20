import { Hono } from 'hono';
import type { Env } from '../types';
import { scanWebsite } from '../services/scanner';
import { generateAiArticlePreviews } from '../services/ai';

export const scanRoutes = new Hono<{ Bindings: Env }>();

scanRoutes.post('/scan', async (c) => {
  try {
    const body = (await c.req.json()) as {
      domain?: string;
      region?: string;
      utmSource?: string;
      utmMedium?: string;
      utmCampaign?: string;
    };
    const rawDomain = body.domain || '';
    const region = body.region || 'Global';
    const utmSource = (body.utmSource || '').slice(0, 120) || null;
    const utmMedium = (body.utmMedium || '').slice(0, 120) || null;
    const utmCampaign = (body.utmCampaign || '').slice(0, 120) || null;

    const baseResult = await scanWebsite(rawDomain, region, {
      assets: c.env.ASSETS,
      host: c.env.APP_URL || '',
    });

    const blockedCrawlers = Object.entries(baseResult.crawlerStatus)
      .filter(([key, value]) => key !== 'hasRobotsTxt' && value === 'blocked')
      .map(([key]) => key);

    // Upgrade previews using Freebuff API (primary), Gemini, or Pollinations Free Web AI (fallback)
    const { previews: aiPreviews, aiProvider } = await generateAiArticlePreviews(
      {
        brandName: baseResult.brandName,
        domain: baseResult.domain,
        industry: baseResult.industry,
        region: baseResult.region,
        summary: baseResult.summary,
        headings: baseResult.signals.headings,
        geoScore: baseResult.geoScore,
        schemaTypes: baseResult.signals.schemaTypes,
        hasJsonLd: baseResult.signals.hasJsonLd,
        blockedCrawlers,
        wordCount: baseResult.signals.wordCount,
      },
      c.env,
      baseResult.previews
    );

    const result = {
      ...baseResult,
      previews: aiPreviews,
      aiProvider,
    };

    // Persist scan in Cloudflare D1
    await c.env.DB.prepare(
      `INSERT INTO scans (
        id, domain, url, brand_name, industry, region, summary,
        geo_score, crawler_status_json, signals_json, previews_json, created_at,
        utm_source, utm_medium, utm_campaign
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        result.id,
        result.domain,
        result.url,
        result.brandName,
        result.industry,
        result.region,
        result.summary,
        result.geoScore,
        JSON.stringify(result.crawlerStatus),
        JSON.stringify(result.signals),
        JSON.stringify(result.previews),
        result.createdAt,
        utmSource,
        utmMedium,
        utmCampaign
      )
      .run();

    // Record in live global activity feed & analytics
    const actId = `act_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const cf = (c.req.raw as unknown as { cf?: { country?: string } }).cf;
    const country = cf?.country || 'GL';
    const evtId = `evt_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;

    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO activity_feed (id, domain, industry, country_code, location_label, event_type, article_count)
         VALUES (?, ?, ?, ?, ?, 'scanned', 5)`
      ).bind(actId, result.domain, result.industry, country, region),
      c.env.DB.prepare(
        `INSERT INTO analytics_events (id, event_type, label, path, country)
         VALUES (?, 'scan', ?, '/', ?)`
      ).bind(evtId, result.domain, country),
    ]);

    return c.json(result, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to scan domain.';
    return c.json({ error: message }, 400);
  }
});

scanRoutes.get('/scans/:id', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare('SELECT * FROM scans WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!row) {
    return c.json({ error: 'Scan not found.' }, 404);
  }

  return c.json({
    id: row.id,
    domain: row.domain,
    url: row.url,
    brandName: row.brand_name,
    industry: row.industry,
    region: row.region,
    summary: row.summary,
    geoScore: row.geo_score,
    crawlerStatus: JSON.parse(String(row.crawler_status_json)),
    signals: JSON.parse(String(row.signals_json)),
    previews: JSON.parse(String(row.previews_json)),
    createdAt: row.created_at,
  });
});
