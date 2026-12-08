import type { AiProvider, Env } from '../types';

/**
 * The AI pool.
 *
 * Every provider is one entry. Entries come from `AI_POOL_JSON` (a secret), so
 * adding a Groq, Z.ai, OpenRouter or Gemini key never needs a code change.
 * The legacy single-provider variables are folded in automatically.
 *
 * Resource use is managed per request:
 *   - providers on cooldown or over their daily cap are skipped;
 *   - the healthy ones run in priority order, except that a provider which has
 *     already spent most of its free daily quota drops behind the rest;
 *   - a failed provider gets an exponential cooldown (429 uses Retry-After);
 *   - the whole attempt chain is bounded by a total time budget;
 *   - identical prompts are served from a D1 cache for a week.
 */
export interface PoolProvider {
  id: string;
  label: string;
  family: AiProvider;
  kind: 'openai' | 'gemini' | 'workers-ai';
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  /** Appended to baseUrl for OpenAI-compatible providers (default /chat/completions). */
  path?: string;
  priority: number;
  maxPerDay?: number;
}

interface PoolConfigEntry {
  id?: string;
  label?: string;
  kind?: string;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  path?: string;
  priority?: number;
  maxPerDay?: number;
  enabled?: boolean;
}

interface PoolState {
  providerId: string;
  failures: number;
  cooldownUntil: number | null;
  callsToday: number;
  day: string | null;
}

interface ProviderResult {
  ok: boolean;
  text?: string;
  status?: number;
  retryAfterMs?: number;
  error?: string;
}

const DEFAULT_ATTEMPT_TIMEOUT_MS = 15_000;
const TOTAL_BUDGET_MS = 26_000;
/** A provider past this share of its daily cap only runs after the others. */
const QUOTA_PRESSURE = 0.7;
const CACHE_TTL_HOURS = 24 * 7;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function familyFor(kind: string, id: string): AiProvider {
  if (id === 'freebuff') return 'freebuff';
  if (kind === 'gemini') return 'gemini';
  if (kind === 'workers-ai') return 'workers-ai';
  if (id === 'pollinations') return 'pollinations-free';
  return 'custom-openai';
}

function normaliseKind(kind: unknown): 'openai' | 'gemini' | 'workers-ai' {
  if (kind === 'gemini' || kind === 'workers-ai') return kind;
  return 'openai';
}

function parsePoolJson(raw: string | undefined): PoolConfigEntry[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : ((parsed as { providers?: unknown[] })?.providers ?? []);
    return Array.isArray(list) ? (list as PoolConfigEntry[]) : [];
  } catch (err) {
    console.warn(`[ai-pool] AI_POOL_JSON is not valid JSON: ${err instanceof Error ? err.message : 'unknown'}`);
    return [];
  }
}

/** All providers this deployment can use, ordered by priority. */
export function loadPool(env: Env): PoolProvider[] {
  const entries: PoolProvider[] = [];
  const seen = new Set<string>();

  const add = (provider: PoolProvider) => {
    if (!provider.id || seen.has(provider.id)) return;
    seen.add(provider.id);
    entries.push(provider);
  };

  for (const raw of parsePoolJson(env.AI_POOL_JSON)) {
    if (!raw || raw.enabled === false) continue;
    const kind = normaliseKind(raw.kind);
    const id = String(raw.id || raw.label || '').trim();
    if (!id) continue;
    if (kind !== 'workers-ai' && !raw.baseUrl) continue;
    if (kind !== 'workers-ai' && raw.apiKey === '') continue;
    add({
      id,
      label: String(raw.label || id),
      kind,
      family: familyFor(kind, id),
      baseUrl: raw.baseUrl ? String(raw.baseUrl).replace(/\/+$/, '') : undefined,
      apiKey: raw.apiKey ? String(raw.apiKey) : undefined,
      model: raw.model ? String(raw.model) : undefined,
      path: raw.path ? String(raw.path) : undefined,
      priority: Number.isFinite(raw.priority) ? Number(raw.priority) : 50,
      maxPerDay: Number.isFinite(raw.maxPerDay) ? Number(raw.maxPerDay) : undefined,
    });
  }

  // Legacy single-provider variables.
  if (env.OPENAI_API_KEY) {
    add({
      id: 'freebuff',
      label: 'Freebuff',
      kind: 'openai',
      family: 'freebuff',
      baseUrl: (env.FREEBUFF_API_URL || 'https://freebuff.com/api/v1/paid').replace(/\/+$/, ''),
      apiKey: env.OPENAI_API_KEY,
      model: env.FREEBUFF_MODEL || 'deepseek/deepseek-v4-flash',
      priority: 10,
    });
  }

  if (env.AI_API_KEY && env.AI_BASE_URL) {
    add({
      id: 'custom-openai',
      label: 'Custom OpenAI-compatible',
      kind: 'openai',
      family: 'custom-openai',
      baseUrl: env.AI_BASE_URL.replace(/\/+$/, ''),
      apiKey: env.AI_API_KEY,
      model: env.AI_MODEL || 'openai/gpt-oss-120b',
      priority: 20,
    });
  }

  if (env.GEMINI_API_KEY) {
    add({
      id: 'gemini',
      label: 'Google Gemini',
      kind: 'gemini',
      family: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
      apiKey: env.GEMINI_API_KEY,
      model: 'gemini-3.5-flash-lite',
      priority: 30,
    });
  }

  add({
    id: 'pollinations',
    label: 'Pollinations (keyless)',
    kind: 'openai',
    family: 'pollinations-free',
    baseUrl: 'https://text.pollinations.ai',
    path: '/openai',
    model: 'openai',
    priority: 90,
  });

  if (env.AI) {
    add({
      id: 'workers-ai',
      label: 'Cloudflare Workers AI',
      kind: 'workers-ai',
      family: 'workers-ai',
      model: env.WORKERS_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      priority: 95,
    });
  }

  return entries.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
}

export function poolFamilies(env: Env): AiProvider[] {
  const families: AiProvider[] = [];
  for (const provider of loadPool(env)) {
    if (!families.includes(provider.family)) families.push(provider.family);
  }
  return families;
}

async function loadStates(env: Env): Promise<Map<string, PoolState>> {
  const map = new Map<string, PoolState>();
  try {
    const rows = await env.DB.prepare(
      'SELECT provider_id, failures, cooldown_until, calls_today, day FROM ai_pool_state'
    ).all<{
      provider_id: string;
      failures: number;
      cooldown_until: string | null;
      calls_today: number;
      day: string | null;
    }>();

    for (const row of rows.results || []) {
      map.set(row.provider_id, {
        providerId: row.provider_id,
        failures: Number(row.failures) || 0,
        cooldownUntil: row.cooldown_until ? Date.parse(row.cooldown_until) : null,
        callsToday: Number(row.calls_today) || 0,
        day: row.day,
      });
    }
  } catch (err) {
    console.warn(`[ai-pool] state read failed: ${err instanceof Error ? err.message : 'unknown'}`);
  }
  return map;
}

async function saveState(env: Env, state: PoolState): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO ai_pool_state (provider_id, failures, cooldown_until, calls_today, day, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(provider_id) DO UPDATE SET
         failures = excluded.failures,
         cooldown_until = excluded.cooldown_until,
         calls_today = excluded.calls_today,
         day = excluded.day,
         updated_at = datetime('now')`
    )
      .bind(
        state.providerId,
        state.failures,
        state.cooldownUntil ? new Date(state.cooldownUntil).toISOString() : null,
        state.callsToday,
        state.day
      )
      .run();
  } catch (err) {
    console.warn(`[ai-pool] state write failed: ${err instanceof Error ? err.message : 'unknown'}`);
  }
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function readCache(
  env: Env,
  key: string
): Promise<{ body: string; providerId: string; family: AiProvider } | null> {
  try {
    const row = await env.DB.prepare(
      `SELECT body, provider_id, family FROM ai_cache
       WHERE cache_key = ? AND created_at >= datetime('now', ?)`
    )
      .bind(key, `-${CACHE_TTL_HOURS} hours`)
      .first<{ body: string; provider_id: string; family: string }>();
    if (!row) return null;
    return { body: row.body, providerId: row.provider_id, family: row.family as AiProvider };
  } catch {
    return null;
  }
}

async function writeCache(
  env: Env,
  key: string,
  providerId: string,
  family: AiProvider,
  body: string
): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO ai_cache (cache_key, provider_id, family, body, created_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(cache_key) DO UPDATE SET
         provider_id = excluded.provider_id,
         family = excluded.family,
         body = excluded.body,
         created_at = datetime('now')`
    )
      .bind(key, providerId, family, body)
      .run();
  } catch {
    // Cache is an optimisation, never a requirement.
  }
}

function extractOpenAiText(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (!trimmed.startsWith('data:')) {
    try {
      const data = JSON.parse(trimmed) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return data.choices?.[0]?.message?.content || null;
    } catch {
      return null;
    }
  }

  let out = '';
  for (const line of trimmed.split(/\r?\n/)) {
    const payload = line.replace(/^data:\s*/, '').trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const chunk = JSON.parse(payload) as {
        choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
      };
      const choice = chunk.choices?.[0];
      out += choice?.delta?.content || choice?.message?.content || '';
    } catch {
      // Ignore keep-alive or malformed chunks.
    }
  }
  return out || null;
}

function retryAfterMs(res: Response): number | undefined {
  const header = res.headers.get('retry-after');
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds, 3600) * 1000;
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.max(0, Math.min(date - Date.now(), 3_600_000));
  return undefined;
}

async function callProvider(
  provider: PoolProvider,
  prompt: string,
  env: Env,
  timeoutMs: number
): Promise<ProviderResult> {
  if (provider.kind === 'workers-ai') {
    if (!env.AI) return { ok: false, error: 'AI binding missing' };
    try {
      const out = await env.AI.run(provider.model || '@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        messages: [
          { role: 'system', content: 'You are an expert PR & GEO editor. Return ONLY valid JSON.' },
          { role: 'user', content: prompt },
        ],
        max_tokens: 4096,
      });
      const text =
        typeof out === 'string' ? out : ((out as { response?: string } | null)?.response ?? '');
      return text ? { ok: true, text } : { ok: false, error: 'empty response' };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'workers-ai error' };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1000, timeoutMs));

  try {
    let url: string;
    let body: unknown;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    if (provider.kind === 'gemini') {
      url = `${provider.baseUrl}/${provider.model}:generateContent?key=${encodeURIComponent(provider.apiKey || '')}`;
      body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
      };
    } else {
      url = `${provider.baseUrl}${provider.path || '/chat/completions'}`;
      if (provider.apiKey) headers.Authorization = `Bearer ${provider.apiKey}`;
      body = {
        model: provider.model,
        messages: [
          { role: 'system', content: 'You are an expert PR & GEO editor. Return ONLY valid JSON.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 4000,
        stream: false,
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return {
        ok: false,
        status: res.status,
        retryAfterMs: retryAfterMs(res),
        error: text.slice(0, 180) || `HTTP ${res.status}`,
      };
    }

    const raw = await res.text();
    if (provider.kind === 'gemini') {
      try {
        const data = JSON.parse(raw) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text =
          data.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || '';
        return text ? { ok: true, text } : { ok: false, status: res.status, error: 'empty response' };
      } catch {
        return { ok: false, status: res.status, error: 'unparseable gemini response' };
      }
    }

    const text = extractOpenAiText(raw);
    return text ? { ok: true, text } : { ok: false, status: res.status, error: 'empty response' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'request failed' };
  } finally {
    clearTimeout(timer);
  }
}

function cooldownFor(result: ProviderResult, failures: number): number {
  if (result.status === 401 || result.status === 403) return 60 * 60_000;
  if (result.status === 402) return 24 * 60 * 60_000;
  if (result.status === 429) return result.retryAfterMs ?? 5 * 60_000;
  if (result.status && result.status >= 500) {
    return Math.min(30_000 * Math.pow(2, Math.max(0, failures - 1)), 15 * 60_000);
  }
  return 60_000;
}

export interface PoolRunResult {
  raw: string | null;
  family: AiProvider;
  providerId: string;
  cached: boolean;
  attempts: Array<{ id: string; ok: boolean; error?: string }>;
}

/**
 * Runs one prompt through the pool. Returns the first usable answer, or a null
 * body when every provider is unavailable (callers fall back to templates).
 */
export async function runPool(
  prompt: string,
  env: Env,
  opts: { cacheKey?: string; budgetMs?: number } = {}
): Promise<PoolRunResult> {
  const providers = loadPool(env);
  const cacheKey = opts.cacheKey ? await sha256(opts.cacheKey) : null;

  if (cacheKey) {
    const hit = await readCache(env, cacheKey);
    if (hit) {
      return { raw: hit.body, family: hit.family, providerId: hit.providerId, cached: true, attempts: [] };
    }
  }

  const states = await loadStates(env);
  const day = today();
  const now = Date.now();

  const usable = providers.filter((provider) => {
    const state = states.get(provider.id);
    if (!state) return true;
    if (state.cooldownUntil && state.cooldownUntil > now) return false;
    if (provider.maxPerDay && state.day === day && state.callsToday >= provider.maxPerDay) return false;
    return true;
  });

  // Priority decides the order; a provider that has spent most of its free
  // daily quota is demoted so its remaining calls are kept for a real outage.
  const pressured = (provider: PoolProvider): number => {
    if (!provider.maxPerDay) return 0;
    const state = states.get(provider.id);
    const calls = state?.day === day ? state.callsToday : 0;
    return calls / provider.maxPerDay >= QUOTA_PRESSURE ? 1 : 0;
  };

  const ordered = [...usable].sort(
    (a, b) => pressured(a) - pressured(b) || a.priority - b.priority || a.id.localeCompare(b.id)
  );

  const attempts: Array<{ id: string; ok: boolean; error?: string }> = [];
  const deadline = now + (opts.budgetMs ?? TOTAL_BUDGET_MS);

  for (const provider of ordered) {
    const remaining = deadline - Date.now();
    if (remaining < 1200) break;

    const timeout = Math.min(DEFAULT_ATTEMPT_TIMEOUT_MS, remaining - 400);
    const result = await callProvider(provider, prompt, env, timeout);
    attempts.push({ id: provider.id, ok: result.ok, error: result.ok ? undefined : result.error });

    const previous = states.get(provider.id);
    const callsToday = previous?.day === day ? previous.callsToday : 0;

    if (result.ok && result.text) {
      await saveState(env, {
        providerId: provider.id,
        failures: 0,
        cooldownUntil: null,
        callsToday: callsToday + 1,
        day,
      });
      if (cacheKey) await writeCache(env, cacheKey, provider.id, provider.family, result.text);
      return { raw: result.text, family: provider.family, providerId: provider.id, cached: false, attempts };
    }

    const failures = (previous?.failures ?? 0) + 1;
    console.warn(`[ai-pool] ${provider.id} failed: ${result.error || 'unknown'}`);
    await saveState(env, {
      providerId: provider.id,
      failures,
      cooldownUntil: Date.now() + cooldownFor(result, failures),
      callsToday,
      day,
    });
  }

  return { raw: null, family: 'template', providerId: 'none', cached: false, attempts };
}

/** Pool view for the admin panel: no keys, only health and routing data. */
export async function describePool(env: Env): Promise<{
  providers: Array<
    PoolProvider & {
      failures: number;
      cooldownUntil: string | null;
      callsToday: number;
      coolingDown: boolean;
    }
  >;
}> {
  const providers = loadPool(env);
  const states = await loadStates(env);
  const day = today();
  const now = Date.now();

  return {
    providers: providers.map((provider) => {
      const state = states.get(provider.id);
      const cooldown = state?.cooldownUntil ?? null;
      return {
        ...provider,
        apiKey: undefined,
        failures: state?.failures ?? 0,
        cooldownUntil: cooldown ? new Date(cooldown).toISOString() : null,
        callsToday: state?.day === day ? state.callsToday : 0,
        coolingDown: Boolean(cooldown && cooldown > now),
      };
    }),
  };
}

export async function resetPoolState(env: Env): Promise<void> {
  try {
    await env.DB.prepare('DELETE FROM ai_pool_state').run();
  } catch (err) {
    console.warn(`[ai-pool] reset failed: ${err instanceof Error ? err.message : 'unknown'}`);
  }
}
