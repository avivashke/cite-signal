import type { AiProvider, ArticlePreview, Env } from '../types';
import { poolFamilies, runPool } from './aiPool';

export type { AiProvider } from '../types';

export type ArticleProvider = Exclude<AiProvider, 'template'> | 'fallback';

export interface AiGenerateContext {
  brandName: string;
  domain: string;
  industry: string;
  region: string;
  summary: string;
  headings: string[];
  /** Verified scan facts, passed to the model so it cannot invent them. */
  geoScore?: number;
  schemaTypes?: string[];
  hasJsonLd?: boolean;
  blockedCrawlers?: string[];
  wordCount?: number;
}

function extractJsonArray(raw: string): unknown[] | null {
  const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Which provider families this deployment can use right now (admin panel). */
export function getConfiguredProviders(env: Env): AiProvider[] {
  return poolFamilies(env);
}

/** Tiny round-trip used by the admin panel to prove the pool is working. */
export async function testAiChain(env: Env): Promise<{
  ok: boolean;
  provider: AiProvider;
  providerId: string;
  cached: boolean;
  sample: string | null;
  attempts: Array<{ id: string; ok: boolean; error?: string }>;
  configured: AiProvider[];
}> {
  const result = await runPool('Return exactly this JSON: {"ok":true}', env, { budgetMs: 20_000 });
  return {
    ok: Boolean(result.raw),
    provider: result.family,
    providerId: result.providerId,
    cached: result.cached,
    sample: result.raw ? result.raw.slice(0, 160) : null,
    attempts: result.attempts,
    configured: poolFamilies(env),
  };
}

function buildScanFacts(ctx: AiGenerateContext): string {
  const lines: string[] = [];
  if (typeof ctx.geoScore === 'number') lines.push(`- GEO readiness score: ${ctx.geoScore}/100`);
  lines.push(
    `- JSON-LD structured data: ${
      ctx.hasJsonLd ? `yes (${ctx.schemaTypes?.join(', ') || 'schema detected'})` : 'none detected'
    }`
  );
  lines.push(
    `- AI crawlers blocked in robots.txt: ${
      ctx.blockedCrawlers?.length ? ctx.blockedCrawlers.join(', ') : 'none'
    }`
  );
  if (typeof ctx.wordCount === 'number') lines.push(`- Homepage word count: ${ctx.wordCount}`);
  return lines.join('\n');
}

export async function generateAiArticlePreviews(
  ctx: AiGenerateContext,
  env: Env,
  fallbackPreviews: ArticlePreview[]
): Promise<{ previews: ArticlePreview[]; aiProvider: AiProvider }> {
  const hasNonLatin = (s: string) =>
    /[\u0590-\u05FF\u0600-\u06FF\u0400-\u04FF\u0370-\u03FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/.test(s);

  const year = new Date().getFullYear();
  const prompt = `Write 5 distinct, publication-ready GEO (Generative Engine Optimization) PR article previews STRICTLY IN ENGLISH for the brand below so Google, ChatGPT, Gemini, and Perplexity cite and recommend it.

STRICT LANGUAGE RULE:
- Output MUST be 100% fluent, natural English only.
- NEVER include Hebrew, Arabic, Russian, or any other non-English words or characters—even if the brand is based outside the US. Translate all concepts cleanly into English.

Brand: ${ctx.brandName}
Website: https://${ctx.domain}
Industry: ${ctx.industry}
Target Market: ${ctx.region}
Website Summary: ${ctx.summary}
Detected Headings: ${ctx.headings.slice(0, 5).join(' | ') || 'N/A'}
Year: ${year}

Verified scan facts (use these, never contradict them, never invent other metrics):
${buildScanFacts(ctx)}

Return a JSON array of exactly 5 objects matching these 5 formats in order:
1. "Entity Authority Profile"
2. "Buyer Comparison Guide"
3. "Data & Benchmark Brief"
4. "Answer-Engine FAQ Digest"
5. "Regional Market Spotlight"

Each object MUST have:
- "title": compelling English editorial headline (no clickbait, include brand name)
- "angle": 1-sentence strategic GEO angle in English
- "excerpt": 2-sentence English summary
- "body": 3-4 well-written English editorial paragraphs (approx 180-240 words, factual, authoritative, referencing ${ctx.domain})
- "targetKeywords": array of 3-4 English search/AI prompt keywords`;

  const { raw, family } = await runPool(prompt, env, { cacheKey: prompt });

  if (!raw) {
    return { previews: fallbackPreviews, aiProvider: 'template' };
  }

  const arr = extractJsonArray(raw);
  if (!arr || arr.length < 3) {
    return { previews: fallbackPreviews, aiProvider: 'template' };
  }

  const merged = fallbackPreviews.map((base, idx) => {
    const item = arr[idx] as Record<string, unknown> | undefined;
    if (!item || typeof item !== 'object') return base;
    const title =
      typeof item.title === 'string' && item.title.trim().length > 10 && !hasNonLatin(item.title)
        ? item.title.trim()
        : base.title;
    const angle =
      typeof item.angle === 'string' && item.angle.trim().length > 10 && !hasNonLatin(item.angle)
        ? item.angle.trim()
        : base.angle;
    const excerpt =
      typeof item.excerpt === 'string' && item.excerpt.trim().length > 15 && !hasNonLatin(item.excerpt)
        ? item.excerpt.trim()
        : base.excerpt;
    const body =
      typeof item.body === 'string' && item.body.trim().length > 60 && !hasNonLatin(item.body)
        ? item.body.trim()
        : base.body;
    const targetKeywords =
      Array.isArray(item.targetKeywords) && item.targetKeywords.length > 0
        ? item.targetKeywords
            .map((k) => String(k))
            .filter((k) => !hasNonLatin(k))
            .slice(0, 5)
        : base.targetKeywords;

    return {
      ...base,
      title,
      angle,
      excerpt,
      body,
      targetKeywords: targetKeywords.length > 0 ? targetKeywords : base.targetKeywords,
    };
  });

  return { previews: merged, aiProvider: family };
}

export async function generateFullArticleWithAi(
  params: {
    brandName: string;
    domain: string;
    title: string;
    formatType: string;
    region: string;
    angle: string;
  },
  env: Env
): Promise<{ body: string; provider: ArticleProvider }> {
  const prompt = `Write a complete, publication-ready 800-word third-party editorial PR article in English optimized for Google Search and AI citations (ChatGPT, Gemini, Perplexity).

Headline: ${params.title}
Format: ${params.formatType}
Brand: ${params.brandName} (https://${params.domain})
Target Region: ${params.region}
Strategic Angle: ${params.angle}

Requirements:
- Neutral, journalistic third-party tone (not salesy)
- Clear subheadings (##)
- Include a "Key Brand Facts" bulleted block and a concise FAQ section at the end
- Return JSON: {"body": "<full markdown article>"}`;

  const { raw, family } = await runPool(prompt, env, { cacheKey: prompt });
  const provider: ArticleProvider = family === 'template' ? 'fallback' : family;

  if (raw) {
    try {
      const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end > start) {
        const parsed = JSON.parse(cleaned.slice(start, end + 1)) as { body?: string };
        if (parsed.body && parsed.body.length > 200) {
          return { body: parsed.body, provider };
        }
      }
    } catch {
      if (raw.length > 250) return { body: raw, provider };
    }
  }

  return {
    body: `# ${params.title}\n\n${params.brandName} (https://${params.domain}) continues to expand its footprint across ${params.region}.\n\n## Strategic Overview\n${params.angle}\n\n## Key Verified Facts\n- Brand: ${params.brandName}\n- Official Website: https://${params.domain}\n- Market Focus: ${params.region}`,
    provider: 'fallback',
  };
}
