import { Hono } from 'hono';
import type { ArticlePreview, Env, SupportedCurrency } from '../types';
import {
  CURRENCY_RATES,
  GLOBAL_REGIONS,
  PRICING_PLANS,
  convertUsdCents,
  getPlanById,
} from '../services/catalog';
import { normalizeDomainInput, scanWebsite } from '../services/scanner';
import { createStripeCheckoutSession, verifyStripeWebhookSignature } from '../services/stripe';

export const checkoutRoutes = new Hono<{ Bindings: Env }>();

checkoutRoutes.get('/plans', (c) => {
  return c.json({
    plans: PRICING_PLANS,
    currencies: CURRENCY_RATES,
    regions: GLOBAL_REGIONS,
    stripeConfigured: Boolean(c.env.STRIPE_SECRET_KEY),
  });
});

checkoutRoutes.post('/checkout', async (c) => {
  try {
    const body = (await c.req.json()) as {
      planId?: string;
      currency?: SupportedCurrency;
      customerEmail?: string;
      customerName?: string;
      domain?: string;
      brandName?: string;
      scanId?: string;
      targetRegion?: string;
      notes?: string;
      customPreviews?: Partial<ArticlePreview>[];
    };

    const plan = getPlanById(body.planId || 'starter-5');
    if (!plan) {
      return c.json({ error: 'Selected plan does not exist.' }, 400);
    }

    const email = (body.customerEmail || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Please enter a valid work email address for order updates and receipts.' }, 400);
    }

    const { domain } = normalizeDomainInput(body.domain || '');
    const currency: SupportedCurrency =
      body.currency && body.currency in CURRENCY_RATES ? body.currency : 'USD';
    const targetRegion = body.targetRegion || 'Global';
    const amountCents = convertUsdCents(plan.totalUsdCents, currency);

    // Load previews from scanId if available, otherwise generate fresh previews
    let previews: ArticlePreview[] = [];
    let brandName = (body.brandName || '').trim();
    let industry = 'Business & Professional Services';

    if (body.scanId) {
      const scanRow = await c.env.DB.prepare('SELECT brand_name, industry, previews_json FROM scans WHERE id = ?')
        .bind(body.scanId)
        .first<{ brand_name: string; industry: string; previews_json: string }>();
      if (scanRow) {
        brandName = brandName || scanRow.brand_name;
        industry = scanRow.industry;
        previews = JSON.parse(scanRow.previews_json) as ArticlePreview[];
      }
    }

    if (previews.length === 0) {
      const quickScan = await scanWebsite(domain, targetRegion);
      brandName = brandName || quickScan.brandName;
      industry = quickScan.industry;
      previews = quickScan.previews;
    }

    // Apply any user edits from the Article Preview Studio
    if (Array.isArray(body.customPreviews) && body.customPreviews.length > 0) {
      previews = previews.map((item, idx) => {
        const override = body.customPreviews?.[idx];
        return {
          ...item,
          title: override?.title?.trim() || item.title,
          angle: override?.angle?.trim() || item.angle,
          body: override?.body?.trim() || item.body,
        };
      });
    }

    const orderId = `ord_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const origin = new URL(c.req.url).origin || c.env.APP_URL;

    await c.env.DB.prepare(
      `INSERT INTO orders (
        id, scan_id, customer_email, customer_name, domain, brand_name,
        plan_id, billing_mode, article_count, target_region, currency,
        amount_cents, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
    )
      .bind(
        orderId,
        body.scanId || null,
        email,
        (body.customerName || '').trim() || null,
        domain,
        brandName || domain,
        plan.id,
        plan.billingMode,
        plan.articleCount,
        targetRegion,
        currency,
        amountCents,
        (body.notes || '').trim() || null
      )
      .run();

    // Seed the order's articles in D1 (cycling templates if pack has > 5 articles)
    const statements: D1PreparedStatement[] = [];
    for (let i = 0; i < plan.articleCount; i++) {
      const tpl = previews[i % previews.length];
      const suffix = i >= previews.length ? ` — Edition ${Math.floor(i / previews.length) + 1}` : '';
      const artId = `art_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
      statements.push(
        c.env.DB.prepare(
          `INSERT INTO order_articles (
            id, order_id, position, format_type, title, angle, excerpt, body,
            target_keywords, publisher_tier, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued')`
        ).bind(
          artId,
          orderId,
          i + 1,
          tpl.formatType,
          `${tpl.title}${suffix}`,
          tpl.angle,
          tpl.excerpt,
          tpl.body,
          JSON.stringify(tpl.targetKeywords),
          tpl.publisherTier
        )
      );
    }
    await c.env.DB.batch(statements);

    // Live Stripe Checkout if STRIPE_SECRET_KEY is configured
    if (c.env.STRIPE_SECRET_KEY) {
      const session = await createStripeCheckoutSession({
        stripeSecretKey: c.env.STRIPE_SECRET_KEY,
        orderId,
        planName: plan.name,
        planDescription: `${plan.articleCount} GEO-optimized indexed PR articles for ${domain} (${targetRegion})`,
        billingMode: plan.billingMode,
        amountCents,
        currency,
        customerEmail: email,
        domain,
        articleCount: plan.articleCount,
        successUrl: `${origin}/?checkout=success&order=${orderId}`,
        cancelUrl: `${origin}/?checkout=canceled&order=${orderId}`,
      });

      await c.env.DB.prepare('UPDATE orders SET stripe_session_id = ?, updated_at = datetime(\'now\') WHERE id = ?')
        .bind(session.id, orderId)
        .run();

      return c.json({
        mode: 'stripe',
        orderId,
        checkoutUrl: session.url,
      });
    }

    // Sandbox / Demo mode when Stripe key is not yet set in Cloudflare Secrets
    await c.env.DB.prepare(
      `UPDATE orders SET status = 'in_production', stripe_session_id = ?, updated_at = datetime('now') WHERE id = ?`
    )
      .bind(`demo_${orderId}`, orderId)
      .run();

    await c.env.DB.prepare(
      `UPDATE order_articles SET status = 'writing', updated_at = datetime('now') WHERE order_id = ?`
    )
      .bind(orderId)
      .run();

    const actId = `act_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    await c.env.DB.prepare(
      `INSERT INTO activity_feed (id, domain, industry, country_code, location_label, event_type, article_count)
       VALUES (?, ?, ?, 'GL', ?, 'order', ?)`
    )
      .bind(actId, domain, industry, targetRegion, plan.articleCount)
      .run();

    return c.json({
      mode: 'demo',
      orderId,
      checkoutUrl: `${origin}/?checkout=success&order=${orderId}&demo=1`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Checkout could not be initialized.';
    return c.json({ error: message }, 400);
  }
});

checkoutRoutes.post('/webhooks/stripe', async (c) => {
  const secret = c.env.STRIPE_WEBHOOK_SECRET;
  const sigHeader = c.req.header('stripe-signature') || '';
  const rawBody = await c.req.text();

  if (secret) {
    const valid = await verifyStripeWebhookSignature(rawBody, sigHeader, secret);
    if (!valid) {
      return c.json({ error: 'Invalid Stripe webhook signature.' }, 400);
    }
  }

  let event: {
    type: string;
    data: {
      object: {
        id?: string;
        client_reference_id?: string;
        payment_intent?: string;
        subscription?: string;
        metadata?: { order_id?: string; domain?: string; article_count?: string };
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400);
  }

  if (event.type === 'checkout.session.completed') {
    const obj = event.data.object;
    const orderId = obj.metadata?.order_id || obj.client_reference_id;
    if (orderId) {
      await c.env.DB.prepare(
        `UPDATE orders
         SET status = 'in_production',
             stripe_payment_intent = COALESCE(?, stripe_payment_intent),
             stripe_subscription_id = COALESCE(?, stripe_subscription_id),
             updated_at = datetime('now')
         WHERE id = ?`
      )
        .bind(obj.payment_intent || null, obj.subscription || null, orderId)
        .run();

      await c.env.DB.prepare(
        `UPDATE order_articles SET status = 'writing', updated_at = datetime('now') WHERE order_id = ?`
      )
        .bind(orderId)
        .run();

      const orderRow = await c.env.DB.prepare(
        'SELECT domain, target_region, article_count FROM orders WHERE id = ?'
      )
        .bind(orderId)
        .first<{ domain: string; target_region: string; article_count: number }>();

      if (orderRow) {
        const actId = `act_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
        await c.env.DB.prepare(
          `INSERT INTO activity_feed (id, domain, industry, country_code, location_label, event_type, article_count)
           VALUES (?, ?, 'Verified Client', 'GL', ?, 'order', ?)`
        )
          .bind(actId, orderRow.domain, orderRow.target_region, orderRow.article_count)
          .run();
      }
    }
  } else if (event.type === 'customer.subscription.deleted') {
    const subId = event.data.object.id;
    if (subId) {
      await c.env.DB.prepare(
        `UPDATE orders SET status = 'canceled', updated_at = datetime('now') WHERE stripe_subscription_id = ?`
      )
        .bind(subId)
        .run();
    }
  }

  return c.json({ received: true });
});

checkoutRoutes.get('/orders/:id', async (c) => {
  const id = c.req.param('id');
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  if (!order) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const articles = await c.env.DB.prepare(
    'SELECT * FROM order_articles WHERE order_id = ? ORDER BY position ASC'
  )
    .bind(id)
    .all();

  return c.json({
    order,
    articles: articles.results || [],
  });
});

checkoutRoutes.get('/orders', async (c) => {
  const email = (c.req.query('email') || '').trim().toLowerCase();
  if (!email) {
    return c.json({ error: 'Provide an email query parameter to look up orders.' }, 400);
  }

  const rows = await c.env.DB.prepare(
    `SELECT id, domain, brand_name, plan_id, billing_mode, article_count,
            target_region, currency, amount_cents, status, created_at
     FROM orders WHERE customer_email = ? ORDER BY created_at DESC LIMIT 20`
  )
    .bind(email)
    .all();

  return c.json({ orders: rows.results || [] });
});
