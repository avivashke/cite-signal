import type { SupportedCurrency } from '../types';

export type PayPalEnv = 'sandbox' | 'live';

export function getPayPalApiBase(env: PayPalEnv): string {
  return env === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
}

export async function getPayPalAccessToken(
  clientId: string,
  clientSecret: string,
  env: PayPalEnv
): Promise<string> {
  const base = getPayPalApiBase(env);
  const auth = btoa(`${clientId}:${clientSecret}`);

  const res = await fetch(`${base}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  const data = (await res.json()) as { access_token?: string; error_description?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || `PayPal auth failed (${res.status})`);
  }
  return data.access_token;
}

export interface CreatePayPalOrderParams {
  clientId: string;
  clientSecret: string;
  env: PayPalEnv;
  orderId: string;
  planName: string;
  domain: string;
  articleCount: number;
  amountCents: number;
  currency: SupportedCurrency;
  returnUrl: string;
  cancelUrl: string;
}

export async function createPayPalOrder(
  params: CreatePayPalOrderParams
): Promise<{ paypalOrderId: string; approveUrl: string | null }> {
  const accessToken = await getPayPalAccessToken(params.clientId, params.clientSecret, params.env);
  const base = getPayPalApiBase(params.env);
  const value = (params.amountCents / 100).toFixed(2);

  const res = await fetch(`${base}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: params.orderId,
          custom_id: params.orderId,
          description: `CiteSignal ${params.planName} — ${params.articleCount} GEO PR articles for ${params.domain}`.slice(0, 127),
          amount: {
            currency_code: params.currency,
            value,
          },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: 'CiteSignal',
            landing_page: 'GUEST_CHECKOUT',
            shipping_preference: 'NO_SHIPPING',
            user_action: 'PAY_NOW',
            return_url: params.returnUrl,
            cancel_url: params.cancelUrl,
          },
        },
      },
    }),
  });

  const data = (await res.json()) as {
    id?: string;
    links?: Array<{ rel?: string; href?: string }>;
    message?: string;
    details?: Array<{ description?: string }>;
  };

  if (!res.ok || !data.id) {
    throw new Error(data.details?.[0]?.description || data.message || `PayPal order error (${res.status})`);
  }

  const approveLink =
    data.links?.find((l) => l.rel === 'payer-action' || l.rel === 'approve')?.href || null;

  return {
    paypalOrderId: data.id,
    approveUrl: approveLink,
  };
}

export async function capturePayPalOrder(
  paypalOrderId: string,
  clientId: string,
  clientSecret: string,
  env: PayPalEnv
): Promise<{ status: string; captureId: string | null }> {
  const accessToken = await getPayPalAccessToken(clientId, clientSecret, env);
  const base = getPayPalApiBase(env);

  const res = await fetch(`${base}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });

  const data = (await res.json()) as {
    status?: string;
    purchase_units?: Array<{
      payments?: { captures?: Array<{ id?: string; status?: string }> };
    }>;
    message?: string;
    details?: Array<{ description?: string; issue?: string }>;
  };

  // Handle idempotent re-capture gracefully
  if (!res.ok && data.details?.[0]?.issue === 'ORDER_ALREADY_CAPTURED') {
    return { status: 'COMPLETED', captureId: null };
  }

  if (!res.ok) {
    throw new Error(data.details?.[0]?.description || data.message || `PayPal capture error (${res.status})`);
  }

  const captureId = data.purchase_units?.[0]?.payments?.captures?.[0]?.id || null;
  return {
    status: data.status || 'UNKNOWN',
    captureId,
  };
}
