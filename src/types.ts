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
  OPENAI_API_KEY?: string;
  FREEBUFF_MODEL?: string;
  FREEBUFF_API_URL?: string;
  AI_API_KEY?: string;
  AI_BASE_URL?: string;
  AI_MODEL?: string;
  /** JSON array of pool providers. See docs/ai-pool.md. */
  AI_POOL_JSON?: string;
  WORKERS_AI_MODEL?: string;
  AI?: Ai;
  RESEND_API_KEY?: string;
  ADMIN_SECRET?: string;
}

export type SupportedCurrency = 'USD' | 'EUR' | 'GBP';

export type AiProvider =
  | 'freebuff'
  | 'custom-openai'
  | 'gemini'
  | 'workers-ai'
  | 'pollinations-free'
  | 'template';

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
  aiProvider?: AiProvider;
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
