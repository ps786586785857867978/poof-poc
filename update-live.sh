#!/usr/bin/env bash
# Puts your latest changes online and refreshes the demo data (meeting point, activity, prices).
# Progress (who paid, who arrived) is kept.
# Run from Terminal:   bash ~/Desktop/poof-poc/update-live.sh
set -e
cd "$(dirname "$0")"
VERCEL="npx --yes vercel@latest"
APP_URL="${APP_URL:-https://poof-poc.vercel.app}"

printf '\n\033[1m1/2  Deploy\033[0m\n'
$VERCEL deploy --prod --yes

printf '\n\033[1m2/2  Refresh the demo data\033[0m\n'
curl -fsS "$APP_URL/api/setup" && echo

printf '\n\033[1mDone.\033[0m Open %s\n' "$APP_URL"
