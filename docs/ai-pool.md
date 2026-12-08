# The AI pool

CiteSignal does not depend on one model provider. It keeps a **pool** of free-tier
providers and picks one per request, so a rate limit on Groq does not stop a scan and
a dead key does not take the product down.

Adding a provider is configuration only: put its key in `AI_POOL_JSON`. No code change,
no redeploy of logic.

---

## How the pool chooses

For every generation request (`POST /api/scan` previews, admin full-article drafting):

1. **Cache first.** The prompt is hashed; an identical prompt answered in the last 7 days
   is served from D1 (`ai_cache`). Repeat scans of the same domain cost nothing.
2. **Filter.** Providers that are cooling down, or that have hit their `maxPerDay`, are skipped.
3. **Order.** The remaining providers run in `priority` order (lower number = tried earlier),
   then id. The one exception: a provider that has already spent 70% of its `maxPerDay`
   moves to the back, so its last calls are kept for when the others fail.
4. **Fail over.** A failed attempt records the error and sets a cooldown, then the next
   provider is tried inside the same request.
5. **Budget.** The whole chain is bounded (26s by default, 15s per attempt), so a slow
   provider cannot hang the scan.
6. **Floor.** If every provider fails, the deterministic template still returns 5 previews.

Cooldowns by failure type:

| Response | Cooldown |
|---|---|
| `401` / `403` (bad key) | 60 minutes |
| `402` (free limit exhausted) | 24 hours |
| `429` (rate limited) | `Retry-After`, else 5 minutes |
| `5xx` | 30s, doubling per consecutive failure, capped at 15 minutes |
| timeout / network | 60 seconds |

State lives in D1 (`ai_pool_state`), so it survives isolates and deployments.
Reset everything from the admin panel with `POST /api/admin/ai/pool/reset`.

---

## Giving the project a key

**Never paste a key into a chat.** Put it in a file that is already git-ignored:

- local: `.dev.vars` or `ai-pool.json` (both ignored)
- production: a Worker secret

```bash
# production — the file holds the real keys and never enters git
npx wrangler secret put AI_POOL_JSON < ai-pool.json

# local
# .dev.vars needs it on ONE line:
AI_POOL_JSON='[{"id":"groq", ... }]'
```

Then confirm:

```bash
curl -H "x-admin-secret: $ADMIN_SECRET" https://cite-signal.com/api/admin/ai/pool
curl -H "x-admin-secret: $ADMIN_SECRET" https://cite-signal.com/api/admin/ai/test
```

`/ai/pool` lists provider ids, models, priorities, today's call count and cooldowns —
never the keys. `/ai/test` runs a one-line prompt and reports which provider answered.

---

## Format

`AI_POOL_JSON` is a JSON array (or `{"providers": [...]}`):

```json
[
  {
    "id": "groq-gpt-oss-120b",
    "label": "Groq — GPT-OSS 120B",
    "kind": "openai",
    "baseUrl": "https://api.groq.com/openai/v1",
    "apiKey": "gsk_...",
    "model": "openai/gpt-oss-120b",
    "priority": 15,
    "maxPerDay": 90
  },
  {
    "id": "zai-glm-4.7-flash",
    "label": "Z.ai — GLM-4.7-Flash",
    "kind": "openai",
    "baseUrl": "https://api.z.ai/api/paas/v4",
    "apiKey": "...",
    "model": "glm-4.7-flash",
    "priority": 25
  },
  {
    "id": "gemini",
    "label": "Google Gemini",
    "kind": "gemini",
    "baseUrl": "https://generativelanguage.googleapis.com/v1beta/models",
    "apiKey": "...",
    "model": "gemini-3.5-flash-lite",
    "priority": 35
  }
]
```

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | stable unique name; also the key in `ai_pool_state` |
| `label` | no | shown in the admin pool view |
| `kind` | no | `openai` (default), `gemini`, `workers-ai` |
| `baseUrl` | yes* | base URL; `/chat/completions` is appended unless `path` is set |
| `path` | no | override the appended path (Pollinations uses `/openai`) |
| `apiKey` | yes* | sent as `Authorization: Bearer` (Gemini: as `?key=`) |
| `model` | yes* | model id for that provider |
| `priority` | no | lower is tried earlier; default 50 |
| `maxPerDay` | no | skip this provider after N successful calls in a UTC day |
| `enabled` | no | set `false` to keep a key but disable it |

\* not required for `workers-ai`.

The legacy single-provider variables (`OPENAI_API_KEY`, `GEMINI_API_KEY`,
`AI_API_KEY`/`AI_BASE_URL`/`AI_MODEL`) are still read and merged in, so nothing
breaks if both exist. A pool entry with the same `id` wins.

---

## Provider recipes (free tiers, verified December 2026)

### Groq — fastest free option

- Key: <https://console.groq.com/keys> (no card)
- Base URL: `https://api.groq.com/openai/v1`
- Models: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`
- Limits: 30 requests/min and 1,000/day per organization — **from 14 December 2026:
  10 requests/min and 100/day**, and the limit is per organization, so extra keys on
  the same account do not add capacity.
- Note: `llama-3.3-70b-versatile` was retired for free accounts in August 2026; use the
  `openai/gpt-oss-*` ids.
- Suggested `maxPerDay`: `90` (leave headroom for the admin test call).

### Z.ai (Zhipu GLM) — free Flash models

- Key: <https://z.ai/manage-apikey/apikey-list> (no card)
- Base URL: `https://api.z.ai/api/paas/v4`
- Free models: `glm-4.7-flash`, `glm-4.5-flash` (`glm-4.6v-flash` for vision)
- Limits: no published number for the free Flash allowance; expect soft throttling.
- Everything else on the platform is pay-as-you-go — keep the model id on a `-flash` row.

### Google Gemini — best free quality for the 5-article prompt

- Key: <https://aistudio.google.com/apikey> (no card)
- `kind`: `gemini`
- Base URL: `https://generativelanguage.googleapis.com/v1beta/models`
- Model: `gemini-3.5-flash-lite`
- Free tier is per-project with per-minute and per-day caps; JSON mode is used
  (`responseMimeType: application/json`), so output parses reliably.

### OpenRouter — one key, many `:free` models

- Key: <https://openrouter.ai/keys>
- Base URL: `https://openrouter.ai/api/v1`
- Model: any id ending in `:free`, for example `deepseek/deepseek-chat-v3-0324:free`
- Free models are rate limited and rotate; add several entries with different ids if
  you want redundancy.

### Cerebras / Mistral / Together / Hugging Face

All OpenAI-compatible, all with a free or trial allowance:

| Provider | Base URL |
|---|---|
| Cerebras | `https://api.cerebras.ai/v1` |
| Mistral | `https://api.mistral.ai/v1` |
| Together | `https://api.together.xyz/v1` |
| Hugging Face router | `https://router.huggingface.co/v1` |

### Cloudflare Workers AI

No key: the `[ai]` binding in `wrangler.toml` is enough. Free allocation is 10,000
neurons per day per account, shared with everything else on the account, and it reaches
your account even in local development. Keep it late in the chain (`priority: 95`) and
set `maxPerDay` if you want a hard ceiling.

### Pollinations — keyless, but one reply per 45s

Built in with `priority: 90`. Useful as a last resort before Workers AI; it cannot
produce the 5-article preview on its own.

---

## Why not automate the Gemini / Grok web chat UIs?

Scraping a chat UI is not a provider. It breaks on any markup change, needs a browser
session a Worker does not have, and violates the terms of the service you would be
calling. Grok (xAI) also has no free API tier — only paid. The pool exists so the free
*APIs* above can be mixed instead: same result, stable, and inside the rules.

---

## Operating notes

- **One scan = one generation.** The 5 previews are a single request, so a provider
  needs to answer once, not five times.
- **Caching is aggressive by design.** A domain whose facts have not changed is served
  from cache for 7 days. Clear it with
  `npx wrangler d1 execute citesignal-db --remote --command "DELETE FROM ai_cache"`.
- **Quota math.** Groq's 100/day plus Z.ai's unpublished allowance plus Gemini's free
  tier is comfortably enough for the first hundreds of scans; add a key when
  `/api/admin/ai/pool` shows a provider cooling down often.
- **Logs.** Every failure logs one line: `[ai-pool] <id> failed: <status/reason>`.
  Watch them with `npx wrangler tail`.
