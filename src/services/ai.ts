import type { ArticlePreview, Env } from '../types';

export interface AiGenerateContext {
  brandName: string;
  domain: string;
  industry: string;
  region: string;
  summary: string;
  headings: string[];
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

async function callGemini(prompt: string, apiKey: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14_000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: 'application/json',
        },
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function callFreeWebAi(prompt: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11_000);
  try {
    const res = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: [
          {
            role: 'system',
            content: 'You are an expert PR & Generative Engine Optimization (GEO) editor. Return ONLY valid JSON.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateAiArticlePreviews(
  ctx: AiGenerateContext,
  env: Env,
  fallbackPreviews: ArticlePreview[]
): Promise<{ previews: ArticlePreview[]; aiProvider: 'gemini' | 'pollinations-free' | 'template' }> {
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

  let rawText: string | null = null;
  let aiProvider: 'gemini' | 'pollinations-free' | 'template' = 'template';

  if (env.GEMINI_API_KEY) {
    rawText = await callGemini(prompt, env.GEMINI_API_KEY);
    if (rawText) aiProvider = 'gemini';
  }

  if (!rawText) {
    rawText = await callFreeWebAi(prompt);
    if (rawText) aiProvider = 'pollinations-free';
  }

  if (!rawText) {
    return { previews: fallbackPreviews, aiProvider: 'template' };
  }

  const arr = extractJsonArray(rawText);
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

  return { previews: merged, aiProvider };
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
): Promise<{ body: string; provider: 'gemini' | 'pollinations-free' | 'fallback' }> {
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

  let raw: string | null = null;
  let provider: 'gemini' | 'pollinations-free' | 'fallback' = 'fallback';

  if (env.GEMINI_API_KEY) {
    raw = await callGemini(prompt, env.GEMINI_API_KEY);
    if (raw) provider = 'gemini';
  }
  if (!raw) {
    raw = await callFreeWebAi(prompt);
    if (raw) provider = 'pollinations-free';
  }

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
