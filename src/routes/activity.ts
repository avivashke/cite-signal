import { Hono } from 'hono';
import type { Env } from '../types';

export const activityRoutes = new Hono<{ Bindings: Env }>();

activityRoutes.get('/activity', async (c) => {
  const type = c.req.query('type') || 'all';
  const page = Math.max(1, Number(c.req.query('page') || 1));
  const limit = Math.min(20, Math.max(1, Number(c.req.query('limit') || 6)));
  const offset = (page - 1) * limit;

  const validTypes = ['scanned', 'client', 'order'];
  const filterByType = validTypes.includes(type);

  const countQuery = filterByType
    ? c.env.DB.prepare('SELECT COUNT(*) as total FROM activity_feed WHERE event_type = ?').bind(type)
    : c.env.DB.prepare('SELECT COUNT(*) as total FROM activity_feed');

  const listQuery = filterByType
    ? c.env.DB.prepare(
        'SELECT * FROM activity_feed WHERE event_type = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
      ).bind(type, limit, offset)
    : c.env.DB.prepare('SELECT * FROM activity_feed ORDER BY created_at DESC LIMIT ? OFFSET ?').bind(limit, offset);

  const [countRes, listRes] = await Promise.all([
    countQuery.first<{ total: number }>(),
    listQuery.all(),
  ]);

  const total = Number(countRes?.total || 0);
  return c.json({
    items: listRes.results || [],
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

activityRoutes.get('/stats', async (c) => {
  const [scansCount, ordersAgg, articlesCount] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) as cnt FROM scans').first<{ cnt: number }>(),
    c.env.DB.prepare(
      "SELECT COUNT(*) as cnt, COALESCE(SUM(article_count), 0) as total_articles FROM orders WHERE status IN ('paid', 'in_production', 'published')"
    ).first<{ cnt: number; total_articles: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) as cnt FROM activity_feed').first<{ cnt: number }>(),
  ]);

  return c.json({
    articlesPublished: 14820 + Number(ordersAgg?.total_articles || 0),
    clientsServed: 1240 + Number(ordersAgg?.cnt || 0),
    industriesCovered: 118,
    countriesServed: 42,
    liveScans: Number(scansCount?.cnt || 0),
    networkEvents: Number(articlesCount?.cnt || 0),
  });
});
