#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

FAIL=0

# 1. Fail if any .env file (except .env.example) or secret artifact is tracked or staged.
BAD_FILES="$(git ls-files --cached | grep -E '(^|/)\.env($|\.)' | grep -vE '(^|/)\.env\.example$' || true)"
if [[ -n "$BAD_FILES" ]]; then
  echo "FAIL: Tracked .env file(s) detected:"
  echo "$BAD_FILES"
  FAIL=1
fi

BAD_ARTIFACTS="$(git ls-files --cached | grep -E '\.(keystore|jks|apk|aab)$' || true)"
if [[ -n "$BAD_ARTIFACTS" ]]; then
  echo "FAIL: Tracked keystore or build artifact(s) detected:"
  echo "$BAD_ARTIFACTS"
  FAIL=1
fi

# 2. Fail if any tracked file contains a CoinGecko API key pattern (CG- + 20+ chars).
# Exclude this script itself from pattern self-match.
PATTERN_HITS="$(git grep -n -E 'CG-[A-Za-z0-9_-]{20,}' -- ':!scripts/check-secrets.sh' || true)"
if [[ -n "$PATTERN_HITS" ]]; then
  echo "FAIL: Potential CoinGecko API key pattern found in tracked files:"
  echo "$PATTERN_HITS" | cut -d: -f1,2
  FAIL=1
fi

# 3. Fail if any tracked file contains the literal COINGECKO_API_KEY from local .env files.
for env_file in ".env" "server/.env" "app/.env"; do
  if [[ -f "$env_file" ]]; then
    KEY_VAL="$(grep -E '^COINGECKO_API_KEY=' "$env_file" | head -n1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^["'\'']//' -e 's/["'\'']$//' || true)"
    if [[ -n "$KEY_VAL" ]]; then
      if git grep -q -F -- "$KEY_VAL" -- ':!scripts/check-secrets.sh'; then
        echo "FAIL: Value of COINGECKO_API_KEY from $env_file found in tracked files!"
        FAIL=1
      fi
    fi
  fi
done

if [[ "$FAIL" -ne 0 ]]; then
  echo "Secret scan FAILED."
  exit 1
fi

echo "Secret scan passed."
