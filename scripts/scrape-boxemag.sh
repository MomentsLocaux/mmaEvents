#!/bin/bash

source .env

BOXEMAG_SOURCE_ID="0190c6af-761a-4498-be3d-eebd05a1fcc8"

FUNCTION_URL="${VITE_SUPABASE_URL}/functions/v1/scrape-events"

echo "📰 Starting Boxemag Scraper..."
echo "Function URL: $FUNCTION_URL"
echo "Source ID: $BOXEMAG_SOURCE_ID"
echo ""
echo "⚠️  Rate limiting: 8 seconds between requests"
echo "🎯 Strategy: Sitemap-only ingestion"
echo ""

curl -X POST "$FUNCTION_URL" \
  -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"source_id\": \"$BOXEMAG_SOURCE_ID\"}" \
  | jq .

echo ""
echo "✅ Scraper execution completed"
echo ""
echo "To check results:"
echo "  SELECT COUNT(*) FROM events WHERE source_id = '$BOXEMAG_SOURCE_ID';"
