import { Hono } from 'hono';
import type { Env } from '../types';
import { scanWebsite } from '../services/scanner';

export const scanRoutes = new Hono<{ Bindings: Env }>();

scanRoutes.post('/scan', async (c) => {
  try {
    const body = (await c.req.json()) as { domain?: string; region?: string };
    const rawDomain = body.domain || '';
    const region = body.region || 'Global';

    const result = await scanWebsite(rawDomain, region);

    // Persist scan in Cloudflare D1
    await c.env.DB.prepare(
      `INSERT INTO scans (
        id, domain, url, brand_name, industry, region, summary,
        geo_score, crawler_status_json, signals_json, previews_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        result.createdAt
      )
      .run();

    // Record in live global activity feed
    const actId = `act_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    await c.env.DB.prepare(
      `INSERT INTO activity_feed (id, domain, industry, country_code, location_label, event_type, article_count)
       VALUES (?, ?, ?, ?, ?, 'scanned', 5)`
    )
      .bind(actId, result.domain, result.industry, 'GL', region)
      .run();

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
