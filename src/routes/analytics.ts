import { Hono } from 'hono';
import type { Env } from '../types';
import { sendEmail } from '../services/email';

export const analyticsRoutes = new Hono<{ Bindings: Env }>();

const ALLOWED_EVENTS = new Set([
  'pageview',
  'click',
  'scan',
  'checkout_open',
  'checkout_submit',
  'whatsapp_click',
  'contact_submit',
  'report_email',
  'report_share',
]);

analyticsRoutes.get('/public-config', (c) => {
  return c.json({
    supportEmail: 'support@cite-signal.com',
    whatsappNumber: (c.env.WHATSAPP_NUMBER || '').replace(/[^\d]/g, ''),
    hasGemini: Boolean(c.env.GEMINI_API_KEY),
  });
});

analyticsRoutes.post('/track', async (c) => {
  try {
    const body = (await c.req.json()) as {
      eventType?: string;
      label?: string;
      path?: string;
      referrer?: string;
    };

    const eventType = body.eventType && ALLOWED_EVENTS.has(body.eventType) ? body.eventType : 'click';
    const label = (body.label || '').slice(0, 120);
    const path = (body.path || '/').slice(0, 200);
    const referrer = (body.referrer || '').slice(0, 250);
    const cf = (c.req.raw as unknown as { cf?: { country?: string } }).cf;
    const country = cf?.country || 'XX';

    const id = `evt_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    await c.env.DB.prepare(
      `INSERT INTO analytics_events (id, event_type, label, path, country, referrer)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(id, eventType, label || null, path, country, referrer || null)
      .run();

    return c.json({ ok: true });
  } catch {
    return c.json({ ok: false }, 400);
  }
});

analyticsRoutes.post('/contact', async (c) => {
  try {
    const body = (await c.req.json()) as {
      name?: string;
      email?: string;
      domain?: string;
      message?: string;
    };

    const name = (body.name || '').trim().slice(0, 100);
    const email = (body.email || '').trim().toLowerCase().slice(0, 160);
    const domain = (body.domain || '').trim().slice(0, 160);
    const message = (body.message || '').trim().slice(0, 2000);

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5) {
      return c.json({ error: 'Please fill in your name, a valid email, and your message.' }, 400);
    }

    const id = `msg_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    await c.env.DB.prepare(
      `INSERT INTO contact_messages (id, name, email, domain, message)
       VALUES (?, ?, ?, ?, ?)`
    )
      .bind(id, name, email, domain || null, message)
      .run();

    const cf = (c.req.raw as unknown as { cf?: { country?: string } }).cf;
    const evtId = `evt_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    await c.env.DB.prepare(
      `INSERT INTO analytics_events (id, event_type, label, path, country)
       VALUES (?, 'contact_submit', ?, '/', ?)`
    )
      .bind(evtId, email, cf?.country || 'XX')
      .run();

    const ownerEmail = c.env.OWNER_EMAIL || 'avivashke95@gmail.com';
    await sendEmail(c.env, {
      to: ownerEmail,
      replyTo: email,
      subject: `[CiteSignal Contact] New inquiry from ${name}${domain ? ` (${domain})` : ''}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;color:#0f172a">
          <h3>New Contact Message on CiteSignal</h3>
          <p><strong>Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          ${domain ? `<p><strong>Website:</strong> ${domain}</p>` : ''}
          <p><strong>Message:</strong></p>
          <blockquote style="border-left:3px solid #1d4ed8;padding-left:12px;color:#334155">${message.replace(/\n/g, '<br/>')}</blockquote>
        </div>
      `,
    });

    return c.json({ ok: true, id });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Unable to send message.' }, 400);
  }
});
