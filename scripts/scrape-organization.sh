#!/bin/bash

set -e

if [ ! -f .env ]; then
  echo "❌ Error: .env file not found"
  exit 1
fi

source .env

if [ -z "$VITE_SUPABASE_URL" ]; then
  echo "❌ Error: VITE_SUPABASE_URL not found in .env"
  exit 1
fi

FUNCTION_URL="${VITE_SUPABASE_URL}/functions/v1/scrape-organizations"

ORGANIZATION_SLUG=${1:-}

if [ -z "$ORGANIZATION_SLUG" ]; then
  echo "🥊 Scraping ALL MMA Organizations"
  echo ""
  echo "Organizations to scrape:"
  echo "  - UFC (15 seconds rate limit)"
  echo "  - PFL (5 seconds rate limit)"
  echo "  - ONE Championship (5 seconds rate limit)"
  echo "  - Brave CF (5 seconds rate limit)"
  echo "  - ACA (5 seconds rate limit)"
  echo "  - Hexagone MMA (5 seconds rate limit)"
  echo "  - ARES FC (5 seconds rate limit)"
  echo ""
  echo "⚠️  This will take a significant amount of time"
  echo "⚠️  Strict rate limiting and robots.txt compliance enforced"
  echo ""

  curl -X POST "$FUNCTION_URL" \
    -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY" \
    -H "Content-Type: application/json" \
    -d '{}' \
    | jq .
else
  echo "🥊 Scraping: $ORGANIZATION_SLUG"
  echo ""

  curl -X POST "$FUNCTION_URL" \
    -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY" \
    -H "Content-Type: application/json" \
    -d "{\"organization_slug\": \"$ORGANIZATION_SLUG\"}" \
    | jq .
fi

echo ""
echo "✅ Scraper execution completed"
echo ""
echo "To check results:"
echo "  SELECT o.name, COUNT(e.id) as events_count"
echo "  FROM organizations o"
echo "  LEFT JOIN events e ON e.organization_id = o.id"
echo "  GROUP BY o.id, o.name;"
