import type { SupportedCurrency } from '../types';

export interface CreateCheckoutParams {
  stripeSecretKey: string;
  orderId: string;
  planName: string;
  planDescription: string;
  billingMode: 'payment' | 'subscription';
  amountCents: number;
  currency: SupportedCurrency;
  customerEmail: string;
  domain: string;
  articleCount: number;
  successUrl: string;
  cancelUrl: string;
}

export interface StripeCheckoutResponse {
  id: string;
  url: string;
}

export async function createStripeCheckoutSession(
  params: CreateCheckoutParams
): Promise<StripeCheckoutResponse> {
  const form = new URLSearchParams();
  form.set('mode', params.billingMode);
  form.set('success_url', params.successUrl);
  form.set('cancel_url', params.cancelUrl);
  form.set('customer_email', params.customerEmail);
  form.set('client_reference_id', params.orderId);
  form.set('allow_promotion_codes', 'true');
  form.set('metadata[order_id]', params.orderId);
  form.set('metadata[domain]', params.domain);
  form.set('metadata[article_count]', String(params.articleCount));

  form.set('line_items[0][quantity]', '1');
  form.set('line_items[0][price_data][currency]', params.currency.toLowerCase());
  form.set('line_items[0][price_data][unit_amount]', String(params.amountCents));
  form.set('line_items[0][price_data][product_data][name]', `CiteSignal — ${params.planName} (${params.domain})`);
  form.set('line_items[0][price_data][product_data][description]', params.planDescription);

  if (params.billingMode === 'subscription') {
    form.set('line_items[0][price_data][recurring][interval]', 'month');
  }

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.stripeSecretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  const data = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
  if (!res.ok || !data.id || !data.url) {
    throw new Error(data.error?.message || `Stripe Checkout error (${res.status})`);
  }

  return { id: data.id, url: data.url };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyStripeWebhookSignature(
  payload: string,
  signatureHeader: string,
  webhookSecret: string
): Promise<boolean> {
  const parts = signatureHeader.split(',');
  let timestamp = '';
  const signatures: string[] = [];

  for (const part of parts) {
    const [k, v] = part.split('=');
    if (k === 't' && v) timestamp = v;
    if (k === 'v1' && v) signatures.push(v);
  }

  if (!timestamp || signatures.length === 0) return false;

  // Reject replay attacks older than 5 minutes
  const tsSeconds = Number(timestamp);
  if (!Number.isFinite(tsSeconds) || Math.abs(Date.now() / 1000 - tsSeconds) > 300) {
    return false;
  }

  const signedPayload = `${timestamp}.${payload}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(webhookSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const macBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(signedPayload));
  const computedHex = [...new Uint8Array(macBuffer)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return signatures.some((sig) => timingSafeEqual(sig, computedHex));
}
