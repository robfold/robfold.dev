#!/usr/bin/env bash
# Deploy wrapper. Use: agent-deploy-doctor --fast && AGENT_DEPLOY_DOCTOR_OK=1 npm run cf:deploy -- <staging|production>
# Order (Owner rule 2026-12-06): branch → PR → staging → read back → merge → production.
# - staging: ships only a pushed commit (HEAD = origin/<branch>) and records its commit and tree
#   in .git/ship-staging-shas.
# - production: HEAD must equal origin/main and that tree must already have shipped to staging.
# - Stops if the working tree is dirty. Builds and tests before any Cloudflare credential is loaded.
#   The deploy message is git:<full SHA>.
# - Credentials: the environment, an untracked scripts/ship.local.sh, or the Capitome global key
#   in bwx `cloudflare-capitome-global-api-key`. Values are never printed.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
fail() { printf 'SHIP_FAIL: %s\n' "$1" >&2; exit 1; }

TARGET="${1:-}"
[ "$TARGET" = "staging" ] || [ "$TARGET" = "production" ] || fail "target must be staging or production"
[ -z "$(git status --porcelain)" ] || fail "working tree is dirty; commit before shipping"
git fetch -q origin
SHA="$(git rev-parse HEAD)"
TREE="$(git rev-parse "HEAD^{tree}")"
LEDGER="$(git rev-parse --git-dir)/ship-staging-shas"

if [ "$TARGET" = "staging" ]; then
  BRANCH="$(git rev-parse --abbrev-ref HEAD)"
  [ "$(git rev-parse "origin/$BRANCH" 2>/dev/null || true)" = "$SHA" ] || fail "push $BRANCH first (HEAD must equal origin/$BRANCH)"
  export CLOUDFLARE_ENV=staging
else
  [ "$(git rev-parse origin/main)" = "$SHA" ] || fail "production ships only origin/main (HEAD must equal origin/main)"
  grep -q " $TREE\$" "$LEDGER" 2>/dev/null || fail "this tree was never shipped to staging; ship staging and read it back first"
  unset CLOUDFLARE_ENV
fi

npm run sync
npm run check

if [ -f scripts/ship.local.sh ]; then
  # shellcheck source=/dev/null
  . scripts/ship.local.sh
fi
if [ -z "${CLOUDFLARE_API_TOKEN:-}${CLOUDFLARE_API_KEY:-}" ]; then
  CLOUDFLARE_API_KEY="$(bwx item cloudflare-capitome-global-api-key 2>/dev/null | tr -d '\000-\010\013-\037' | jq -r '.notes // empty' | grep -oE 'cfk_[A-Za-z0-9]+' | head -1 || true)"
  export CLOUDFLARE_API_KEY
  export CLOUDFLARE_EMAIL="${CLOUDFLARE_EMAIL:-Admin@capitome.com}"
fi
[ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ] || fail "CLOUDFLARE_ACCOUNT_ID is not set"
[ -n "${CLOUDFLARE_API_TOKEN:-}${CLOUDFLARE_API_KEY:-}" ] || fail "no Cloudflare credential in the environment"

npx --no-install wrangler deploy --message "git:${SHA}"

if [ "$TARGET" = "staging" ]; then
  printf '%s %s\n' "$SHA" "$TREE" >> "$LEDGER"
fi
printf 'SHIP_OK %s %s\n' "$TARGET" "$SHA"
