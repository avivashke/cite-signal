export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_NAME: string;
  APP_URL: string;
  DEFAULT_CURRENCY: string;
  OWNER_EMAIL: string;
  WHATSAPP_NUMBER: string;
  EMAIL_FROM?: string;
  PAYPAL_ENV?: 'sandbox' | 'live';
  PAYPAL_CLIENT_ID?: string;
  PAYPAL_CLIENT_SECRET?: string;
  GEMINI_API_KEY?: string;
  RESEND_API_KEY?: string;
  ADMIN_SECRET?: string;
}

export type SupportedCurrency = 'USD' | 'EUR' | 'GBP';

export interface ArticlePreview {
  index: number;
  formatType: string;
  badge: string;
  title: string;
  angle: string;
  excerpt: string;
  body: string;
  targetKeywords: string[];
  publisherTier: string;
  estimatedWordCount: number;
  aiCitationReason: string;
}

export interface CrawlerStatus {
  gptBot: 'allowed' | 'blocked' | 'unknown';
  perplexityBot: 'allowed' | 'blocked' | 'unknown';
  claudeBot: 'allowed' | 'blocked' | 'unknown';
  googleExtended: 'allowed' | 'blocked' | 'unknown';
  hasRobotsTxt: boolean;
}

export interface BrandSignals {
  title: string;
  description: string;
  h1: string;
  headings: string[];
  hasJsonLd: boolean;
  schemaTypes: string[];
  hasOpenGraph: boolean;
  canonicalUrl: string;
  wordCount: number;
  fetchedLive: boolean;
}

export interface ScanResult {
  id: string;
  domain: string;
  url: string;
  brandName: string;
  industry: string;
  region: string;
  summary: string;
  geoScore: number;
  aiProvider?: 'gemini' | 'pollinations-free' | 'template';
  scoreBreakdown: {
    entityClarity: number;
    structuredData: number;
    aiCrawlerAccess: number;
    thirdPartyCorroboration: number;
  };
  crawlerStatus: CrawlerStatus;
  signals: BrandSignals;
  previews: ArticlePreview[];
  createdAt: string;
}

export interface PricingPlan {
  id: string;
  name: string;
  tagline: string;
  billingMode: 'payment' | 'subscription';
  articleCount: number;
  unitPriceUsdCents: number;
  totalUsdCents: number;
  badge?: string;
  popular?: boolean;
  features: string[];
}
