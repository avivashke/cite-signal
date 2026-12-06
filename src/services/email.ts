import type { Env } from '../types';

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

export async function sendEmail(
  env: Env,
  params: SendEmailParams
): Promise<{ sent: boolean; provider: string; error?: string }> {
  const from = env.EMAIL_FROM || 'CiteSignal <onboarding@resend.dev>';

  if (!env.RESEND_API_KEY) {
    return {
      sent: false,
      provider: 'none',
      error: 'RESEND_API_KEY secret is not configured yet.',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { sent: false, provider: 'resend', error: `Resend ${res.status}: ${errText}` };
    }
    return { sent: true, provider: 'resend' };
  } catch (err) {
    return {
      sent: false,
      provider: 'resend',
      error: err instanceof Error ? err.message : 'Email send failed',
    };
  }
}

export async function buildAndSendDailyDigest(env: Env): Promise<{
  sent: boolean;
  provider: string;
  error?: string;
  summary: Record<string, unknown>;
}> {
  const ownerEmail = env.OWNER_EMAIL || 'avivashke95@gmail.com';

  const [eventCounts, topCountries, topClicks, recentScans, recentOrders, recentContacts] =
    await Promise.all([
      env.DB.prepare(
        `SELECT event_type, COUNT(*) as cnt
         FROM analytics_events
         WHERE created_at >= datetime('now', '-24 hours')
         GROUP BY event_type`
      ).all<{ event_type: string; cnt: number }>(),
      env.DB.prepare(
        `SELECT country, COUNT(*) as cnt
         FROM analytics_events
         WHERE created_at >= datetime('now', '-24 hours') AND event_type = 'pageview'
         GROUP BY country
         ORDER BY cnt DESC
         LIMIT 8`
      ).all<{ country: string; cnt: number }>(),
      env.DB.prepare(
        `SELECT label, COUNT(*) as cnt
         FROM analytics_events
         WHERE created_at >= datetime('now', '-24 hours') AND event_type IN ('click', 'whatsapp_click')
         GROUP BY label
         ORDER BY cnt DESC
         LIMIT 8`
      ).all<{ label: string; cnt: number }>(),
      env.DB.prepare(
        `SELECT domain, industry, geo_score, region, created_at
         FROM scans
         WHERE created_at >= datetime('now', '-24 hours')
         ORDER BY created_at DESC
         LIMIT 15`
      ).all<{ domain: string; industry: string; geo_score: number; region: string; created_at: string }>(),
      env.DB.prepare(
        `SELECT id, customer_email, domain, plan_id, amount_cents, currency, status, created_at
         FROM orders
         WHERE created_at >= datetime('now', '-24 hours')
         ORDER BY created_at DESC`
      ).all<{
        id: string;
        customer_email: string;
        domain: string;
        plan_id: string;
        amount_cents: number;
        currency: string;
        status: string;
        created_at: string;
      }>(),
      env.DB.prepare(
        `SELECT name, email, domain, message, created_at
         FROM contact_messages
         WHERE created_at >= datetime('now', '-24 hours')
         ORDER BY created_at DESC`
      ).all<{ name: string; email: string; domain: string | null; message: string; created_at: string }>(),
    ]);

  const counts: Record<string, number> = {};
  for (const row of eventCounts.results || []) {
    counts[row.event_type] = Number(row.cnt || 0);
  }

  const pageviews = counts.pageview || 0;
  const clicks = counts.click || 0;
  const whatsappClicks = counts.whatsapp_click || 0;
  const checkoutOpens = counts.checkout_open || 0;
  const scansList = recentScans.results || [];
  const ordersList = recentOrders.results || [];
  const contactsList = recentContacts.results || [];
  const countriesList = topCountries.results || [];
  const clicksList = topClicks.results || [];

  const totalRevenueCents = ordersList
    .filter((o) => o.status !== 'pending' && o.status !== 'canceled')
    .reduce((acc, o) => acc + Number(o.amount_cents || 0), 0);

  const dateStr = new Date().toISOString().slice(0, 10);
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;color:#0f172a;line-height:1.5">
      <h2 style="margin-bottom:4px">CiteSignal — Daily Activity Digest (${dateStr})</h2>
      <p style="color:#475569;margin-top:0">Last 24 hours on <a href="${env.APP_URL}">${env.APP_URL}</a></p>

      <table style="width:100%;border-collapse:collapse;margin:16px 0">
        <tr>
          <td style="padding:12px;border:1px solid #e2e8f0;text-align:center"><strong>${pageviews}</strong><br/><span style="font-size:12px;color:#64748b">Pageviews</span></td>
          <td style="padding:12px;border:1px solid #e2e8f0;text-align:center"><strong>${clicks}</strong><br/><span style="font-size:12px;color:#64748b">Button Clicks</span></td>
          <td style="padding:12px;border:1px solid #e2e8f0;text-align:center"><strong>${scansList.length}</strong><br/><span style="font-size:12px;color:#64748b">Sites Scanned</span></td>
          <td style="padding:12px;border:1px solid #e2e8f0;text-align:center"><strong>${checkoutOpens}</strong><br/><span style="font-size:12px;color:#64748b">Checkout Opens</span></td>
          <td style="padding:12px;border:1px solid #e2e8f0;text-align:center"><strong>${whatsappClicks}</strong><br/><span style="font-size:12px;color:#64748b">WhatsApp Clicks</span></td>
        </tr>
      </table>

      <h3>Orders (${ordersList.length}) — Revenue: $${(totalRevenueCents / 100).toFixed(2)}</h3>
      ${
        ordersList.length === 0
          ? '<p style="color:#64748b">No new orders in the last 24 hours.</p>'
          : `<ul>${ordersList
              .map(
                (o) =>
                  `<li><strong>${o.domain}</strong> (${o.customer_email}) — ${o.plan_id} · ${(o.amount_cents / 100).toFixed(2)} ${o.currency} · <em>${o.status}</em></li>`
              )
              .join('')}</ul>`
      }

      <h3>Scanned Websites (${scansList.length})</h3>
      ${
        scansList.length === 0
          ? '<p style="color:#64748b">No websites scanned in the last 24 hours.</p>'
          : `<ul>${scansList
              .map((s) => `<li><strong>${s.domain}</strong> — ${s.industry} (${s.region}) · GEO Score: ${s.geo_score}/100</li>`)
              .join('')}</ul>`
      }

      <h3>Top Visitor Countries</h3>
      <p>${countriesList.length ? countriesList.map((c) => `${c.country}: ${c.cnt}`).join(' · ') : 'No visitor data yet.'}</p>

      <h3>Top Clicked Elements</h3>
      <p>${clicksList.length ? clicksList.map((c) => `${c.label || 'Button'}: ${c.cnt}`).join(' · ') : 'No clicks recorded yet.'}</p>

      <h3>Contact Messages (${contactsList.length})</h3>
      ${
        contactsList.length === 0
          ? '<p style="color:#64748b">No new contact messages.</p>'
          : `<ul>${contactsList
              .map((m) => `<li><strong>${m.name}</strong> (${m.email}): ${m.message}</li>`)
              .join('')}</ul>`
      }

      <p style="margin-top:24px;font-size:12px;color:#64748b">
        Manage orders &amp; publish live URLs in your <a href="${env.APP_URL}/admin">Admin Dashboard</a>.
      </p>
    </div>
  `;

  const result = await sendEmail(env, {
    to: ownerEmail,
    subject: `[CiteSignal Daily] ${pageviews} views · ${scansList.length} scans · ${ordersList.length} orders (${dateStr})`,
    html,
  });

  return {
    ...result,
    summary: {
      pageviews,
      clicks,
      whatsappClicks,
      checkoutOpens,
      scans: scansList.length,
      orders: ordersList.length,
      contacts: contactsList.length,
      totalRevenueCents,
    },
  };
}
