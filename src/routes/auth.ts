import { Hono } from 'hono';
import type { Env } from '../types';
import {
  buildSessionCookie,
  createSession,
  deleteCurrentSession,
  getSessionUser,
  hashPassword,
  verifyPassword,
} from '../services/auth';

export const authRoutes = new Hono<{ Bindings: Env }>();

authRoutes.post('/auth/register', async (c) => {
  try {
    const body = (await c.req.json()) as { name?: string; email?: string; password?: string };
    const name = (body.name || '').trim().slice(0, 80);
    const email = (body.email || '').trim().toLowerCase().slice(0, 160);
    const password = body.password || '';

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Please enter your name and a valid email address.' }, 400);
    }
    if (password.length < 8) {
      return c.json({ error: 'Password must be at least 8 characters long.' }, 400);
    }

    const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (existing) {
      return c.json({ error: 'An account with this email already exists. Please sign in.' }, 409);
    }

    const id = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const pwHash = await hashPassword(password);

    await c.env.DB.prepare(
      `INSERT INTO users (id, email, name, role, password_hash) VALUES (?, ?, ?, 'customer', ?)`
    )
      .bind(id, email, name, pwHash)
      .run();

    const token = await createSession(c.env.DB, id);
    c.header('Set-Cookie', buildSessionCookie(token));

    return c.json({
      user: { id, email, name, role: 'customer' },
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Registration failed.' }, 400);
  }
});

authRoutes.post('/auth/login', async (c) => {
  try {
    const body = (await c.req.json()) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !password) {
      return c.json({ error: 'Please enter your email and password.' }, 400);
    }

    const ownerEmail = (c.env.OWNER_EMAIL || 'avivashke95@gmail.com').toLowerCase();

    let user = await c.env.DB.prepare(
      'SELECT id, email, name, role, password_hash, created_at FROM users WHERE email = ?'
    )
      .bind(email)
      .first<{
        id: string;
        email: string;
        name: string;
        role: 'customer' | 'admin';
        password_hash: string;
        created_at: string;
      }>();

    // Auto-bootstrap or sync Admin account for OWNER_EMAIL using ADMIN_SECRET
    if (email === ownerEmail && c.env.ADMIN_SECRET && password === c.env.ADMIN_SECRET) {
      if (!user) {
        const id = `usr_admin_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
        const pwHash = await hashPassword(password);
        await c.env.DB.prepare(
          `INSERT INTO users (id, email, name, role, password_hash) VALUES (?, ?, 'CiteSignal Admin', 'admin', ?)`
        )
          .bind(id, email, pwHash)
          .run();
        user = { id, email, name: 'CiteSignal Admin', role: 'admin', password_hash: pwHash, created_at: new Date().toISOString() };
      } else if (user.role !== 'admin') {
        await c.env.DB.prepare("UPDATE users SET role = 'admin' WHERE id = ?").bind(user.id).run();
        user.role = 'admin';
      }
    } else {
      if (!user) {
        return c.json({ error: 'Invalid email or password.' }, 401);
      }
      const ok = await verifyPassword(password, user.password_hash);
      if (!ok) {
        return c.json({ error: 'Invalid email or password.' }, 401);
      }
    }

    const token = await createSession(c.env.DB, user.id);
    c.header('Set-Cookie', buildSessionCookie(token));

    return c.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Sign in failed.' }, 400);
  }
});

authRoutes.post('/auth/logout', async (c) => {
  await deleteCurrentSession(c);
  c.header('Set-Cookie', buildSessionCookie('', true));
  return c.json({ ok: true });
});

authRoutes.get('/auth/me', async (c) => {
  const user = await getSessionUser(c);
  return c.json({ user });
});

authRoutes.get('/portal/dashboard', async (c) => {
  const user = await getSessionUser(c);
  if (!user) {
    return c.json({ error: 'Please sign in to access your portal.' }, 401);
  }

  const ordersRes = await c.env.DB.prepare(
    `SELECT * FROM orders WHERE customer_email = ? ORDER BY created_at DESC LIMIT 30`
  )
    .bind(user.email)
    .all<Record<string, unknown>>();

  const orders = ordersRes.results || [];
  const ordersWithArticles = await Promise.all(
    orders.map(async (order) => {
      const arts = await c.env.DB.prepare(
        'SELECT * FROM order_articles WHERE order_id = ? ORDER BY position ASC'
      )
        .bind(String(order.id))
        .all();
      return {
        ...order,
        articles: arts.results || [],
      };
    })
  );

  return c.json({
    user,
    orders: ordersWithArticles,
  });
});
