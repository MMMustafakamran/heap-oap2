#!/usr/bin/env bash
# CI env files from repo secrets (never logged). Run by the workflow before start-all.sh.
set -eu
[ -n "${OPENAI_API_KEY:-}" ] || echo "::warning::secret OPENAI_API_KEY is not set; the doc agents will fail"
printf 'OPENAI_API_KEY=%s\n' "$OPENAI_API_KEY" > backend/.env
