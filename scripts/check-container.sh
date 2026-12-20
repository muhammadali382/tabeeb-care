#!/usr/bin/env bash
# Always use a unique Compose project so cleanup cannot target the development volume.
set -euo pipefail
cd "$(dirname "$0")/.."
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
export SESSION_SECRET="$(openssl rand -hex 32)"
export APP_PORT=0
unset GROQ_API_KEY MAIL_WEBHOOK_URL MAIL_WEBHOOK_SECRET APP_ORIGIN VIDEO_ROOM_BASE
unset CHECKOUT_URL CHECKOUT_ORIGIN CHECKOUT_SECRET PAYMENT_CALLBACK_SECRET

project="tabeeb-test-$(openssl rand -hex 8)"
compose=(docker compose --env-file /dev/null --project-name "$project" -f compose.yaml)
"${compose[@]}" config --quiet
trap '"${compose[@]}" down --volumes --remove-orphans' EXIT
"${compose[@]}" up --build --detach app
address=$("${compose[@]}" port app 3000)
port="${address##*:}"
[[ "$port" =~ ^[1-9][0-9]*$ ]]
# Docker may accept the port before Next.js can respond and reset the first connection.
# Retry only this read-only readiness probe. The smoke test creates an account once.
curl --retry 20 --retry-all-errors --retry-delay 2 --retry-max-time 60 --max-time 10 \
  --fail --silent --show-error \
  "http://127.0.0.1:$port/" --output /dev/null
SMOKE_PORT="$port" node scripts/smoke.mjs

# Keep immutable local IDs so that publication never rebuilds after the smoke test.
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  for service in app migrate; do
    container=$("${compose[@]}" ps --all --quiet "$service")
    id=$(docker inspect --format '{{.Image}}' "$container")
    [[ "$id" =~ ^sha256:[0-9a-f]{64}$ ]]
    echo "$service=$id" >> "$GITHUB_OUTPUT"
  done
fi
