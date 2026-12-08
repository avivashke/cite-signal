import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env } from './types';
import { scanRoutes } from './routes/scan';
import { checkoutRoutes } from './routes/checkout';
import { activityRoutes } from './routes/activity';
import { adminRoutes } from './routes/admin';
import { analyticsRoutes } from './routes/analytics';
import { authRoutes } from './routes/auth';
import { reportRoutes } from './routes/report';
import { buildAndSendDailyDigest } from './services/email';

const app = new Hono<{ Bindings: Env }>();

app.use('/api/*', cors());

app.get('/api/health', (c) => {
  return c.json({
    ok: true,
    service: c.env.APP_NAME || 'CiteSignal',
    timestamp: new Date().toISOString(),
  });
});

app.route('/api', authRoutes);
app.route('/api', scanRoutes);
app.route('/api', checkoutRoutes);
app.route('/api', activityRoutes);
app.route('/api', analyticsRoutes);
app.route('/api/admin', adminRoutes);
app.route('/', reportRoutes);

app.all('*', async (c) => {
  if (c.env.ASSETS) {
    const url = new URL(c.req.url);
    // Programmatic pages use clean URLs: /geo-for/saas -> /geo-for/saas.html
    if (/^\/(geo-for|vs|data-study)\/[a-z0-9-]+$/.test(url.pathname)) {
      url.pathname = `${url.pathname}.html`;
      return c.env.ASSETS.fetch(new Request(url.toString(), c.req.raw));
    }
    if (
      url.pathname === '/terms' ||
      url.pathname === '/privacy' ||
      url.pathname === '/refunds' ||
      url.pathname === '/admin' ||
      url.pathname === '/portal' ||
      url.pathname === '/geo-vs-seo' ||
      url.pathname === '/get-cited-by-chatgpt' ||
      url.pathname === '/ai-citation-decay'
    ) {
      url.pathname = `${url.pathname}.html`;
      return c.env.ASSETS.fetch(new Request(url.toString(), c.req.raw));
    }
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('Not Found', 404);
});

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(buildAndSendDailyDigest(env));
  },
};
