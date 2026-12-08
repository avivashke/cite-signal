import { Hono } from 'hono';
import type { Env } from '../types';
import { generateFullArticleWithAi, getConfiguredProviders, testAiChain } from '../services/ai';
import { describePool, resetPoolState } from '../services/aiPool';
import { buildAndSendDailyDigest } from '../services/email';
import { getSessionUser } from '../services/auth';

export const adminRoutes = new Hono<{ Bindings: Env }>();

adminRoutes.use('*', async (c, next) => {
  const sessionUser = await getSessionUser(c);
  if (sessionUser && sessionUser.role === 'admin') {
    await next();
    return;
  }

  const secret = c.env.ADMIN_SECRET;
  const provided = c.req.header('x-admin-secret');
  if (secret && provided && provided === secret) {
    await next();
    return;
  }

  return c.json({ error: 'Unauthorized. Please sign in with your Admin account.' }, 401);
});

adminRoutes.get('/overview', async (c) => {
  const [orders, events24h, events7d, contacts, recentScans, users, leads] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 50').all(),
    c.env.DB.prepare(
      `SELECT event_type, COUNT(*) as cnt FROM analytics_events
       WHERE created_at >= datetime('now', '-24 hours') GROUP BY event_type`
    ).all<{ event_type: string; cnt: number }>(),
    c.env.DB.prepare(
      `SELECT event_type, COUNT(*) as cnt FROM analytics_events
       WHERE created_at >= datetime('now', '-7 days') GROUP BY event_type`
    ).all<{ event_type: string; cnt: number }>(),
    c.env.DB.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 30').all(),
    c.env.DB.prepare(
      'SELECT id, domain, brand_name, industry, region, geo_score, created_at FROM scans ORDER BY created_at DESC LIMIT 20'
    ).all(),
    c.env.DB.prepare(
      'SELECT id, email, name, role, created_at FROM users ORDER BY created_at DESC LIMIT 50'
    ).all(),
    c.env.DB.prepare(
      'SELECT id, email, domain, geo_score, source, created_at FROM scan_leads ORDER BY created_at DESC LIMIT 50'
    ).all(),
  ]);

  const toMap = (rows: Array<{ event_type: string; cnt: number }>) => {
    const out: Record<string, number> = {};
    for (const r of rows) out[r.event_type] = Number(r.cnt || 0);
    return out;
  };

  return c.json({
    orders: orders.results || [],
    analytics24h: toMap(events24h.results || []),
    analytics7d: toMap(events7d.results || []),
    contacts: contacts.results || [],
    recentScans: recentScans.results || [],
    users: users.results || [],
    leads: leads.results || [],
    config: {
      aiProviders: getConfiguredProviders(c.env),
      hasFreebuff: Boolean(c.env.OPENAI_API_KEY),
      freebuffModel: c.env.FREEBUFF_MODEL || 'deepseek/deepseek-v4-flash',
      hasGemini: Boolean(c.env.GEMINI_API_KEY),
      hasResend: Boolean(c.env.RESEND_API_KEY),
      ownerEmail: c.env.OWNER_EMAIL || 'avivashke95@gmail.com',
    },
  });
});

adminRoutes.get('/ai/test', async (c) => {
  const result = await testAiChain(c.env);
  return c.json(result);
});

adminRoutes.get('/ai/pool', async (c) => {
  const pool = await describePool(c.env);
  return c.json(pool);
});

adminRoutes.post('/ai/pool/reset', async (c) => {
  await resetPoolState(c.env);
  return c.json({ ok: true, message: 'Cooldowns and failure counters cleared.' });
});

adminRoutes.get('/orders', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 100').all();
  return c.json({ orders: rows.results || [] });
});

adminRoutes.get('/orders/:id', async (c) => {
  const id = c.req.param('id');
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  if (!order) return c.json({ error: 'Order not found' }, 404);
  const articles = await c.env.DB.prepare(
    'SELECT * FROM order_articles WHERE order_id = ? ORDER BY position ASC'
  )
    .bind(id)
    .all();
  return c.json({ order, articles: articles.results || [] });
});

adminRoutes.patch('/orders/:id', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json()) as { status?: string };
  if (body.status) {
    await c.env.DB.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(body.status, id)
      .run();
  }
  const updated = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  return c.json({ order: updated });
});

adminRoutes.patch('/articles/:id', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json()) as {
    title?: string;
    body?: string;
    status?: string;
    published_url?: string;
    indexed_google?: boolean;
    cited_chatgpt?: boolean;
    cited_gemini?: boolean;
    cited_perplexity?: boolean;
  };

  await c.env.DB.prepare(
    `UPDATE order_articles
     SET title = COALESCE(?, title),
         body = COALESCE(?, body),
         status = COALESCE(?, status),
         published_url = COALESCE(?, published_url),
         indexed_google = COALESCE(?, indexed_google),
         cited_chatgpt = COALESCE(?, cited_chatgpt),
         cited_gemini = COALESCE(?, cited_gemini),
         cited_perplexity = COALESCE(?, cited_perplexity),
         updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      body.title ?? null,
      body.body ?? null,
      body.status ?? null,
      body.published_url ?? null,
      body.indexed_google !== undefined ? (body.indexed_google ? 1 : 0) : null,
      body.cited_chatgpt !== undefined ? (body.cited_chatgpt ? 1 : 0) : null,
      body.cited_gemini !== undefined ? (body.cited_gemini ? 1 : 0) : null,
      body.cited_perplexity !== undefined ? (body.cited_perplexity ? 1 : 0) : null,
      id
    )
    .run();

  const updated = await c.env.DB.prepare('SELECT * FROM order_articles WHERE id = ?').bind(id).first();
  return c.json({ article: updated });
});

adminRoutes.post('/articles/:id/generate', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(
    `SELECT a.*, o.brand_name, o.domain, o.target_region
     FROM order_articles a
     JOIN orders o ON o.id = a.order_id
     WHERE a.id = ?`
  )
    .bind(id)
    .first<{
      id: string;
      title: string;
      format_type: string;
      angle: string;
      brand_name: string;
      domain: string;
      target_region: string;
    }>();

  if (!row) return c.json({ error: 'Article not found' }, 404);

  const generated = await generateFullArticleWithAi(
    {
      brandName: row.brand_name,
      domain: row.domain,
      title: row.title,
      formatType: row.format_type,
      region: row.target_region,
      angle: row.angle,
    },
    c.env
  );

  await c.env.DB.prepare("UPDATE order_articles SET body = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(generated.body, id)
    .run();

  return c.json({ ok: true, provider: generated.provider, body: generated.body });
});

adminRoutes.post('/digest/send', async (c) => {
  const result = await buildAndSendDailyDigest(c.env);
  return c.json(result);
});
