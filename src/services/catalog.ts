import type { PricingPlan, SupportedCurrency } from '../types';

export const CURRENCY_RATES: Record<SupportedCurrency, { symbol: string; multiplier: number; label: string }> = {
  USD: { symbol: '$', multiplier: 1.0, label: 'USD ($)' },
  EUR: { symbol: '€', multiplier: 0.92, label: 'EUR (€)' },
  GBP: { symbol: '£', multiplier: 0.79, label: 'GBP (£)' },
};

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'starter-5',
    name: 'Starter Pack',
    tagline: 'Launch your first corroborated AI entity footprint.',
    billingMode: 'payment',
    articleCount: 5,
    unitPriceUsdCents: 950,
    totalUsdCents: 4750,
    features: [
      '5 GEO-structured PR & editorial articles',
      'Published across 5 independent indexed domains',
      'Google, ChatGPT, Gemini & Perplexity crawl-ready',
      'Full editorial preview & edits before publishing',
      'Live indexing & citation tracking links',
    ],
  },
  {
    id: 'growth-10',
    name: 'Growth Authority',
    tagline: 'Recommended for brands competing in national & global AI answers.',
    billingMode: 'payment',
    articleCount: 10,
    unitPriceUsdCents: 890,
    totalUsdCents: 8900,
    badge: 'Most Popular',
    popular: true,
    features: [
      '10 GEO-structured articles across Tier-1 & niche sites',
      'Comparison, FAQ, stats & brand authority formats',
      'Entity consistency audit + JSON-LD recommendations',
      'Multi-region distribution (US, UK, EU, APAC)',
      'Priority indexing queue + PDF client report',
    ],
  },
  {
    id: 'scale-25',
    name: 'Agency Scale',
    tagline: 'High-volume distribution for SEO agencies & multi-market brands.',
    billingMode: 'payment',
    articleCount: 25,
    unitPriceUsdCents: 790,
    totalUsdCents: 19750,
    badge: 'Best Value',
    features: [
      '25 indexed PR articles across diverse publisher networks',
      'White-label reporting for agency clients',
      'Custom anchor, brand facts & competitor positioning',
      'Dedicated multi-country publication scheduling',
      'Direct order portal & CSV export of live URLs',
    ],
  },
  {
    id: 'citation-guard-monthly',
    name: 'Citation Guard',
    tagline: 'Continuous monthly publishing to prevent AI Citation Decay.',
    billingMode: 'subscription',
    articleCount: 8,
    unitPriceUsdCents: 850,
    totalUsdCents: 6800,
    badge: 'Recurring GEO',
    features: [
      '8 fresh indexed articles published every month',
      'Protects against 70% weekly AI citation volatility',
      'Monthly AI visibility re-scan & crawler check',
      'Cancel or pause anytime in one click',
      'Priority placement on high-trust business outlets',
    ],
  },
];

export const GLOBAL_REGIONS = [
  { id: 'Global', label: 'Global (English Worldwide)' },
  { id: 'North America', label: 'North America (US & Canada)' },
  { id: 'United Kingdom', label: 'United Kingdom & Ireland' },
  { id: 'Europe', label: 'Europe (EU & Switzerland)' },
  { id: 'APAC', label: 'Asia-Pacific (SG, AU, JP)' },
  { id: 'MENA', label: 'Middle East & Africa (UAE, IL)' },
];

export function getPlanById(planId: string): PricingPlan | undefined {
  return PRICING_PLANS.find((p) => p.id === planId);
}

export function convertUsdCents(usdCents: number, currency: SupportedCurrency): number {
  const rate = CURRENCY_RATES[currency]?.multiplier ?? 1;
  return Math.round((usdCents * rate) / 10) * 10;
}

export function formatMoney(cents: number, currency: SupportedCurrency): string {
  const symbol = CURRENCY_RATES[currency]?.symbol ?? '$';
  const amount = (cents / 100).toFixed(2);
  return `${symbol}${amount.endsWith('.00') ? amount.slice(0, -3) : amount}`;
}
