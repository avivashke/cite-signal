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
import { capturePayPalOrder, createPayPalOrder } from '../services/paypal';
import { sendEmail } from '../services/email';

export const checkoutRoutes = new Hono<{ Bindings: Env }>();

export async function markOrderPaidAndNotify(env: Env, orderId: string, captureId: string | null) {
  await env.DB.prepare(
    `UPDATE orders
     SET status = 'in_production',
         paypal_capture_id = COALESCE(?, paypal_capture_id),
         updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(captureId, orderId)
    .run();

  await env.DB.prepare(
    `UPDATE order_articles SET status = 'writing', updated_at = datetime('now') WHERE order_id = ?`
  )
    .bind(orderId)
    .run();

  const orderRow = await env.DB.prepare(
    'SELECT id, customer_email, domain, brand_name, plan_id, target_region, article_count, amount_cents, currency FROM orders WHERE id = ?'
  )
    .bind(orderId)
    .first<{
      id: string;
      customer_email: string;
      domain: string;
      brand_name: string;
      plan_id: string;
      target_region: string;
      article_count: number;
      amount_cents: number;
      currency: string;
    }>();

  if (!orderRow) return;

  const actId = `act_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  await env.DB.prepare(
    `INSERT INTO activity_feed (id, domain, industry, country_code, location_label, event_type, article_count)
     VALUES (?, ?, 'Verified Client', 'GL', ?, 'order', ?)`
  )
    .bind(actId, orderRow.domain, orderRow.target_region, orderRow.article_count)
    .run();

  const amountText = `${(orderRow.amount_cents / 100).toFixed(2)} ${orderRow.currency}`;
  const ownerEmail = env.OWNER_EMAIL || 'avivashke95@gmail.com';
  const appUrl = env.APP_URL || 'https://cite-signal.com';

  await Promise.all([
    sendEmail(env, {
      to: ownerEmail,
      subject: `[CiteSignal PAID ORDER] ${orderRow.domain} — ${amountText} (${orderRow.article_count} articles)`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;color:#0f172a">
          <h2>New Paid Order on CiteSignal (PayPal)!</h2>
          <p><strong>Order ID:</strong> ${orderRow.id}</p>
          <p><strong>Customer:</strong> ${orderRow.customer_email}</p>
          <p><strong>Domain:</strong> ${orderRow.domain} (${orderRow.target_region})</p>
          <p><strong>Plan:</strong> ${orderRow.plan_id} (${orderRow.article_count} articles)</p>
          <p><strong>Amount Paid:</strong> ${amountText}</p>
          <p><a href="${appUrl}/admin">Open Admin Dashboard to fulfill &amp; publish →</a></p>
        </div>
      `,
    }),
    sendEmail(env, {
      to: orderRow.customer_email,
      subject: `Order Confirmed — Your ${orderRow.article_count} GEO PR Articles for ${orderRow.domain}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;color:#0f172a">
          <h2>Thank you for ordering with CiteSignal!</h2>
          <p>We received your payment (${amountText}) for <strong>${orderRow.domain}</strong>. Your ${orderRow.article_count} GEO-optimized PR articles are now in production.</p>
          <p><strong>Order ID:</strong> ${orderRow.id}</p>
          <p>Track publication status and live indexed links anytime in your Customer Portal:</p>
          <p><a href="${appUrl}/?checkout=success&order=${orderRow.id}">Track Your Order →</a></p>
        </div>
      `,
    }),
  ]);
}

checkoutRoutes.get('/plans', (c) => {
  const paypalEnv = c.env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox';
  return c.json({
    plans: PRICING_PLANS,
    currencies: CURRENCY_RATES,
    regions: GLOBAL_REGIONS,
    paypalConfigured: Boolean(c.env.PAYPAL_CLIENT_ID && c.env.PAYPAL_CLIENT_SECRET),
    paypalEnv,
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
      const quickScan = await scanWebsite(domain, targetRegion, {
        assets: c.env.ASSETS,
        host: c.env.APP_URL || '',
      });
      brandName = brandName || quickScan.brandName;
      industry = quickScan.industry;
      previews = quickScan.previews;
    }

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
        amount_cents, status, payment_provider, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'paypal', ?)`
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

    // Real PayPal Checkout (Cards + PayPal) when credentials are configured
    if (c.env.PAYPAL_CLIENT_ID && c.env.PAYPAL_CLIENT_SECRET) {
      const paypalEnv = c.env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox';
      const pp = await createPayPalOrder({
        clientId: c.env.PAYPAL_CLIENT_ID,
        clientSecret: c.env.PAYPAL_CLIENT_SECRET,
        env: paypalEnv,
        orderId,
        planName: plan.name,
        domain,
        articleCount: plan.articleCount,
        amountCents,
        currency,
        returnUrl: `${origin}/api/paypal/return?order=${orderId}`,
        cancelUrl: `${origin}/?checkout=canceled&order=${orderId}`,
      });

      await c.env.DB.prepare(
        "UPDATE orders SET paypal_order_id = ?, updated_at = datetime('now') WHERE id = ?"
      )
        .bind(pp.paypalOrderId, orderId)
        .run();

      return c.json({
        mode: 'paypal',
        orderId,
        paypalOrderId: pp.paypalOrderId,
        checkoutUrl: pp.approveUrl,
      });
    }

    // Demo Mode before PayPal keys are added
    await c.env.DB.prepare(
      `UPDATE orders SET status = 'in_production', paypal_order_id = ?, updated_at = datetime('now') WHERE id = ?`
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

// PayPal return callback — captures payment server-side and redirects to Customer Order Portal
checkoutRoutes.get('/paypal/return', async (c) => {
  const orderId = c.req.query('order') || '';
  const paypalOrderId = c.req.query('token') || '';
  const origin = new URL(c.req.url).origin || c.env.APP_URL;

  if (!orderId || !paypalOrderId || !c.env.PAYPAL_CLIENT_ID || !c.env.PAYPAL_CLIENT_SECRET) {
    return c.redirect(`${origin}/?checkout=error`);
  }

  try {
    const paypalEnv = c.env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox';
    const captured = await capturePayPalOrder(
      paypalOrderId,
      c.env.PAYPAL_CLIENT_ID,
      c.env.PAYPAL_CLIENT_SECRET,
      paypalEnv
    );

    if (captured.status === 'COMPLETED') {
      await markOrderPaidAndNotify(c.env, orderId, captured.captureId);
      return c.redirect(`${origin}/?checkout=success&order=${encodeURIComponent(orderId)}`);
    }
    return c.redirect(`${origin}/?checkout=pending&order=${encodeURIComponent(orderId)}`);
  } catch {
    return c.redirect(`${origin}/?checkout=error&order=${encodeURIComponent(orderId)}`);
  }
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
