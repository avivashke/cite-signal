import type { SupportedCurrency } from '../types';

export interface CreatePaddleTransactionParams {
  apiKey: string;
  env: 'sandbox' | 'production';
  orderId: string;
  planId: string;
  planName: string;
  planDescription: string;
  billingMode: 'payment' | 'subscription';
  amountCents: number;
  currency: SupportedCurrency;
  customerEmail: string;
  domain: string;
  articleCount: number;
  catalogPriceId?: string;
}

export interface PaddleTransactionResponse {
  transactionId: string;
  checkoutUrl: string | null;
}

export function getPaddleApiBase(env: 'sandbox' | 'production'): string {
  return env === 'sandbox' ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com';
}

export async function createPaddleTransaction(
  params: CreatePaddleTransactionParams
): Promise<PaddleTransactionResponse> {
  const baseUrl = getPaddleApiBase(params.env);

  const item = params.catalogPriceId
    ? {
        price_id: params.catalogPriceId,
        quantity: 1,
      }
    : {
        quantity: 1,
        price: {
          description: params.planDescription,
          name: `${params.planName} (${params.domain})`,
          unit_price: {
            amount: String(params.amountCents),
            currency_code: params.currency,
          },
          ...(params.billingMode === 'subscription'
            ? {
                billing_cycle: {
                  interval: 'month',
                  frequency: 1,
                },
              }
            : {}),
          product: {
            name: `CiteSignal — ${params.planName}`,
            description: params.planDescription,
            tax_category: 'standard',
          },
        },
      };

  const payload = {
    items: [item],
    currency_code: params.currency,
    collection_mode: 'automatic',
    custom_data: {
      order_id: params.orderId,
      plan_id: params.planId,
      domain: params.domain,
      article_count: String(params.articleCount),
      customer_email: params.customerEmail,
    },
  };

  const res = await fetch(`${baseUrl}/transactions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const json = (await res.json()) as {
    data?: { id?: string; checkout?: { url?: string | null } };
    error?: { detail?: string; code?: string };
  };

  if (!res.ok || !json.data?.id) {
    throw new Error(json.error?.detail || json.error?.code || `Paddle API error (${res.status})`);
  }

  return {
    transactionId: json.data.id,
    checkoutUrl: json.data.checkout?.url || null,
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verifies Paddle Billing `Paddle-Signature` header:
 * Format: `ts=<unix_seconds>;h1=<hex_hmac_sha256>`
 * Signed payload: `${ts}:${rawBody}`
 */
export async function verifyPaddleWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = signatureHeader.split(';');
  let ts = '';
  const hashes: string[] = [];

  for (const part of parts) {
    const [k, v] = part.trim().split('=');
    if (k === 'ts' && v) ts = v;
    if (k === 'h1' && v) hashes.push(v);
  }

  if (!ts || hashes.length === 0) return false;

  // Reject replay attacks older than 5 minutes
  const tsSeconds = Number(ts);
  if (!Number.isFinite(tsSeconds) || Math.abs(Date.now() / 1000 - tsSeconds) > 300) {
    return false;
  }

  const signedPayload = `${ts}:${rawBody}`;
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

  return hashes.some((h) => timingSafeEqual(h, computedHex));
}
