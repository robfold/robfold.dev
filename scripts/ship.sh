#!/usr/bin/env bash
# Deploy wrapper. Use: npm run cf:deploy (run it in the same command chain as the deploy preflight).
# - Stops if the working tree is dirty. The deploy message is git:<full SHA>.
# - Builds and tests before any Cloudflare credential is loaded.
# - Credentials and the account come from the environment, or from an untracked
#   scripts/ship.local.sh that exports CLOUDFLARE_ACCOUNT_ID and an API key or token.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
fail() { printf 'SHIP_FAIL: %s\n' "$1" >&2; exit 1; }

[ -z "$(git status --porcelain)" ] || fail "working tree is dirty; commit before shipping"
SHA="$(git rev-parse HEAD)"

npm run sync
npm run check

if [ -f scripts/ship.local.sh ]; then
  # shellcheck source=/dev/null
  . scripts/ship.local.sh
fi
[ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ] || fail "CLOUDFLARE_ACCOUNT_ID is not set"
[ -n "${CLOUDFLARE_API_TOKEN:-}${CLOUDFLARE_API_KEY:-}" ] || fail "no Cloudflare credential in the environment"

npx --no-install wrangler deploy --message "git:${SHA}"
