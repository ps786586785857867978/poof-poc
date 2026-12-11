#!/usr/bin/env bash
# Puts the Poof POC online in one go:
#   Vercel project + Supabase database + Stripe sandbox, all from the Vercel Marketplace.
# Run from Terminal:   bash ~/Desktop/poof-poc/go-live.sh   (or double-click "Go Live.command")
# Safe to run again if a step fails.

set -e
cd "$(dirname "$0")"
VERCEL="npx --yes vercel@latest"

step() { printf '\n\033[1m%s\033[0m\n' "$1"; }

if ! command -v npx >/dev/null 2>&1; then
  echo "Node.js is not installed. Install it from https://nodejs.org (LTS), then run this again."
  exit 1
fi

step "1/5  Log in to Vercel"
echo "A browser window opens. Log in, or sign up for a free Hobby account if you don't have one."
$VERCEL whoami >/dev/null 2>&1 || $VERCEL login

step "2/5  Create the Vercel project"
$VERCEL link --yes

step "3/5  Add a Supabase database"
echo "If it asks: accept the terms, pick the free plan, and Frankfurt (eu-central-1) as the region."
if $VERCEL integration list 2>/dev/null | grep -q "poof-db"; then
  echo "Already added."
else
  $VERCEL integration add supabase --name poof-db --no-env-pull
fi

step "4/5  Add a Stripe sandbox (no Stripe account needed)"
echo "If it asks: accept the terms."
if $VERCEL integration list 2>/dev/null | grep -q "poof-payments"; then
  echo "Already added."
else
  $VERCEL integration add stripe --name poof-payments --no-claim --no-env-pull
fi

step "5/5  Deploy"
$VERCEL deploy --prod --yes > .vercel/last-deploy-url.txt
$VERCEL inspect "$(cat .vercel/last-deploy-url.txt)" 2>&1 | tee go-live-result.txt

step "Done"
echo "Open the Production link (under Aliases above) on 3 phones and pick a different person on each."
echo "The database tables are created the first time someone opens the app."
