#!/usr/bin/env bash
# Collects free-tier API keys and writes the two files that use them:
#   ai-pool.json  -> the pool config (git-ignored, never committed)
#   .dev.vars     -> local wrangler secrets (git-ignored)
#
# Usage:
#   bash scripts/set-ai-keys.sh            # add/update keys (Enter = keep the existing one)
#   bash scripts/set-ai-keys.sh --sync     # no prompts: rebuild .dev.vars from ai-pool.json
#   bash scripts/set-ai-keys.sh --push     # add/update keys, then upload AI_POOL_JSON to Cloudflare
#
# Keys are typed at a silent prompt, so they never land in shell history or chat.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

PUSH=0
SYNC=0
for arg in "$@"; do
  case "$arg" in
    --push) PUSH=1 ;;
    --sync) SYNC=1 ;;
    *) echo "Unknown argument: $arg" >&2; exit 2 ;;
  esac
done

# $1 = label, $2 = hint, $3/$4 = expected key length range (empty = no check)
ask() {
  local value=""
  while :; do
    printf '%s\n  %s\n  key: ' "$1" "$2" >&2
    read -rs value
    printf '\n' >&2
    value=$(printf '%s' "$value" | tr -d '[:space:]')
    [ -z "$value" ] && break
    if [ -n "${3:-}" ]; then
      local n=${#value}
      if [ "$n" -lt "$3" ] || [ "$n" -gt "$4" ]; then
        printf '  ! %s chars is not a plausible key (expected %s-%s).\n    Paste it again, or press Enter to keep the existing key.\n\n' "$n" "$3" "$4" >&2
        continue
      fi
    fi
    break
  done
  printf '%s' "$value"
}

write_dev_vars() {
  local admin_secret
  admin_secret="$(grep -E '^ADMIN_SECRET=' .dev.vars 2>/dev/null | head -1 | sed -E 's/^ADMIN_SECRET=//; s/^"//; s/"$//')"
  [ -n "$admin_secret" ] || admin_secret="local-admin-123"
  node -e '
    const fs = require("fs");
    const pool = JSON.parse(fs.readFileSync("ai-pool.json", "utf8"));
    if (!pool.length) { console.error("ai-pool.json has no providers."); process.exit(1); }
    const body = `ADMIN_SECRET="${process.argv[1]}"\nAI_POOL_JSON='"'"'${JSON.stringify(pool)}'"'"'\n`;
    fs.writeFileSync(".dev.vars", body);
    console.log(".dev.vars updated: " + pool.length + " provider(s), ADMIN_SECRET kept.");
  ' "$admin_secret"
}

push_secret() {
  echo
  echo "Uploading AI_POOL_JSON to Cloudflare as a Worker secret..."
  npx wrangler secret put AI_POOL_JSON < ai-pool.json
}

if [ "$SYNC" = "1" ]; then
  write_dev_vars || exit 1
  [ "$PUSH" = "1" ] && push_secret
  exit 0
fi

echo "CiteSignal - free-tier AI keys"
echo "Press Enter to skip a provider (an existing key is kept). Keys are hidden while typing."
echo

GROQ_KEY="$(ask "1) Groq - console.groq.com/keys" "starts with gsk_, about 56 chars" 40 80)"
ZAI_KEY="$(ask "2) Z.ai (Zhipu GLM) - z.ai/manage-apikey/apikey-list" "a long hex string, no prefix" 20 90)"
GEMINI_KEY="$(ask "3) Google Gemini - aistudio.google.com/apikey" "starts with AIza or AQ." 25 80)"

GROQ_KEY="$GROQ_KEY" ZAI_KEY="$ZAI_KEY" GEMINI_KEY="$GEMINI_KEY" node <<'NODE'
const fs = require('fs');

// Keys already in the pool are reused when a prompt is skipped, and matched by
// id or baseUrl so renaming a provider never throws its key away.
const previous = new Map();
try {
  for (const p of JSON.parse(fs.readFileSync('ai-pool.json', 'utf8'))) {
    if (p.apiKey) {
      previous.set(p.id, p.apiKey);
      previous.set(p.baseUrl, p.apiKey);
    }
  }
} catch {}

const providers = [];
const reused = [];

const add = (entry) => {
  const existing = previous.get(entry.id) || previous.get(entry.baseUrl) || '';
  const key = entry.apiKey || existing;
  if (!key) return;
  if (!entry.apiKey) reused.push(entry.id);
  providers.push({ ...entry, apiKey: key });
};

add({
  id: 'groq-gpt-oss-120b',
  label: 'Groq — GPT-OSS 120B',
  kind: 'openai',
  baseUrl: 'https://api.groq.com/openai/v1',
  apiKey: process.env.GROQ_KEY || '',
  model: 'openai/gpt-oss-120b',
  priority: 15,
  maxPerDay: 90,
});

add({
  id: 'zai-glm-4.7-flash',
  label: 'Z.ai — GLM-4.7-Flash',
  kind: 'openai',
  baseUrl: 'https://api.z.ai/api/paas/v4',
  apiKey: process.env.ZAI_KEY || '',
  model: 'glm-4.7-flash',
  priority: 25,
  maxPerDay: 400,
});

add({
  id: 'gemini-3.5-flash-lite',
  label: 'Google Gemini 3.5 Flash Lite',
  kind: 'gemini',
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
  apiKey: process.env.GEMINI_KEY || '',
  model: 'gemini-3.5-flash-lite',
  priority: 35,
});

if (!providers.length) {
  console.error('No usable key — nothing written.');
  process.exit(1);
}

fs.writeFileSync('ai-pool.json', JSON.stringify(providers, null, 2) + '\n');
console.log('ai-pool.json written with ' + providers.length + ' provider(s): ' + providers.map((p) => p.id).join(', '));
if (reused.length) console.log('kept existing key(s) for: ' + reused.join(', '));
NODE

[ $? -ne 0 ] && exit 1

write_dev_vars || exit 1
[ "$PUSH" = "1" ] && push_secret
[ "$PUSH" = "1" ] && exit 0

cat <<'NEXT'

Next:
  1. restart the dev server:  npx wrangler dev --ip 127.0.0.1 --port 8788 --local
  2. check the pool:          curl -s -H "x-admin-secret: local-admin-123" \
                                http://127.0.0.1:8788/api/admin/ai/test
NEXT
