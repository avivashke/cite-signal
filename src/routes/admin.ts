import { Hono } from 'hono';
import type { Env } from '../types';

export const adminRoutes = new Hono<{ Bindings: Env }>();

adminRoutes.use('*', async (c, next) => {
  const secret = c.env.ADMIN_SECRET;
  if (!secret) {
    return c.json({ error: 'ADMIN_SECRET is not configured on this Worker.' }, 503);
  }
  const provided = c.req.header('x-admin-secret');
  if (!provided || provided !== secret) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await next();
});

adminRoutes.get('/orders', async (c) => {
  const rows = await c.env.DB.prepare(
    'SELECT * FROM orders ORDER BY created_at DESC LIMIT 100'
  ).all();
  return c.json({ orders: rows.results || [] });
});

adminRoutes.patch('/articles/:id', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json()) as {
    status?: string;
    published_url?: string;
    indexed_google?: boolean;
    cited_chatgpt?: boolean;
    cited_gemini?: boolean;
    cited_perplexity?: boolean;
  };

  await c.env.DB.prepare(
    `UPDATE order_articles
     SET status = COALESCE(?, status),
         published_url = COALESCE(?, published_url),
         indexed_google = COALESCE(?, indexed_google),
         cited_chatgpt = COALESCE(?, cited_chatgpt),
         cited_gemini = COALESCE(?, cited_gemini),
         cited_perplexity = COALESCE(?, cited_perplexity),
         updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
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
