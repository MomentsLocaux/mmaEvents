#!/bin/bash

source .env

UFC_SOURCE_ID="1c0e314f-e1cb-4c66-a089-dd909c0776d9"

FUNCTION_URL="${VITE_SUPABASE_URL}/functions/v1/scrape-ufc"

echo "🥊 Testing UFC Scraper..."
echo "Function URL: $FUNCTION_URL"
echo "Source ID: $UFC_SOURCE_ID"
echo ""

curl -X POST "$FUNCTION_URL" \
  -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"source_id\": \"$UFC_SOURCE_ID\", \"max_events\": 3}" \
  | jq .

echo ""
echo "✅ Scraper test completed"
