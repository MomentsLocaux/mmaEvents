#!/bin/bash

# Event Scraping Helper Script
# Usage: ./scripts/scrape.sh [source_id]

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Load environment variables
if [ -f .env ]; then
  export $(cat .env | grep -v '^#' | xargs)
fi

if [ -z "$VITE_SUPABASE_URL" ]; then
  echo -e "${RED}Error: VITE_SUPABASE_URL not found in .env${NC}"
  exit 1
fi

API_URL="${VITE_SUPABASE_URL}/functions/v1/scrape-events"

if [ -z "$1" ]; then
  echo -e "${YELLOW}Usage: $0 [source_id]${NC}"
  echo ""
  echo "To get source IDs, run:"
  echo "  psql <connection-string> -c 'SELECT id, name FROM sources;'"
  exit 1
fi

SOURCE_ID=$1

echo -e "${GREEN}Starting scraping for source: ${SOURCE_ID}${NC}"
echo "API URL: ${API_URL}"
echo ""

RESPONSE=$(curl -s -X POST "${API_URL}" \
  -H "Content-Type: application/json" \
  -d "{\"source_id\": \"${SOURCE_ID}\"}")

echo "Response:"
echo "${RESPONSE}" | jq '.'

if echo "${RESPONSE}" | jq -e '.success' > /dev/null; then
  echo -e "${GREEN}✓ Scraping completed successfully${NC}"
  echo ""
  echo "Statistics:"
  echo "  - Events found: $(echo "${RESPONSE}" | jq -r '.events_found')"
  echo "  - Events new: $(echo "${RESPONSE}" | jq -r '.events_new')"
  echo "  - Events updated: $(echo "${RESPONSE}" | jq -r '.events_updated')"
else
  echo -e "${RED}✗ Scraping failed${NC}"
  echo "Error: $(echo "${RESPONSE}" | jq -r '.error')"
  exit 1
fi
