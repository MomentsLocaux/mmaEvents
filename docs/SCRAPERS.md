# Scrapers Documentation

## Overview

This application includes multiple web scrapers to collect MMA events data from various sources. Each scraper respects the target site's `robots.txt` rules and implements appropriate crawl delays.

## Available Scrapers

### 1. Generic Events Scraper (`scrape-events`)

**Purpose:** Scrapes events from any website with a sitemap (e.g., Boxemag Ouest-France)

**Features:**
- Sitemap-based URL discovery
- Configurable CSS selectors
- Configurable rate limiting
- Automatic event deduplication

**Usage:**
```bash
curl -X POST "${SUPABASE_URL}/functions/v1/scrape-events" \
  -H "Authorization: Bearer ${SUPABASE_ANON_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"source_id": "SOURCE_UUID"}'
```

### 2. UFC Scraper (`scrape-ufc`)

**Purpose:** Specialized scraper for UFC events with fight card extraction

**Features:**
- Respects UFC robots.txt (15-second crawl delay)
- Extracts full fight cards with bout details
- Fighter names, weight classes, title fights
- Main event detection
- Automatic fight card ordering

**Usage:**
```bash
curl -X POST "${SUPABASE_URL}/functions/v1/scrape-ufc" \
  -H "Authorization: Bearer ${SUPABASE_ANON_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"source_id": "UFC_SOURCE_UUID", "max_events": 10}'
```

**Parameters:**
- `source_id` (required): UUID of the UFC source in the database
- `max_events` (optional): Maximum number of events to scrape (default: 10)

## Anti-Bot Protection

All scrapers implement the following techniques to avoid being blocked:

### Realistic Browser Headers

```typescript
{
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36...',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9...',
  'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Cache-Control': 'max-age=0',
  'Referer': 'https://example.com'
}
```

### Rate Limiting

- Boxemag: 1 second between requests (configurable)
- UFC: 15 seconds between requests (mandatory per robots.txt)

### Timeout Handling

- Sitemap fetching: 15 seconds
- Event page scraping: 20 seconds

## Adding New Sources

### Step 1: Add Source to Database

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'Organization Name',
  'https://example.com/sitemap.xml',
  true,
  '{
    "selectors": {
      "title": "h1.event-title",
      "date": ".event-date",
      "location": ".event-location"
    },
    "rate_limit_ms": 2000
  }'::jsonb
);
```

### Step 2: Test the Scraper

For generic events:
```bash
./scripts/scrape.sh SOURCE_UUID
```

For UFC events:
```bash
./scripts/test-ufc-scraper.sh
```

## Supported MMA Organizations

### Current

1. **UFC** - Ultimate Fighting Championship
   - Sitemap: https://www.ufc.com/sitemap.xml
   - Scraper: `scrape-ufc`
   - Fight cards: ✅

2. **Boxemag Ouest-France** - MMA Events
   - Sitemap: https://boxemag.ouest-france.fr/sitemap_index.xml
   - Scraper: `scrape-events`
   - Fight cards: ❌

### Planned

3. **Bellator MMA**
   - Sitemap: https://www.bellator.com/sitemap.xml
   - Status: Pending

4. **ONE Championship**
   - Sitemap: https://www.onefc.com/sitemap.xml
   - Status: Pending

5. **PFL** - Professional Fighters League
   - Sitemap: https://www.pflmma.com/sitemap.xml
   - Status: Pending

6. **Cage Warriors**
   - Sitemap: https://www.cagewarriors.com/sitemap.xml
   - Status: Pending

## Fight Cards

Fight cards are stored separately in the `fights` table and linked to events via `event_id`.

### Fight Card Structure

```typescript
interface Fight {
  id: string;
  event_id: string;
  fighter_red: string;
  fighter_blue: string;
  weight_class: string;
  bout_order: number;
  is_title_fight: boolean;
  is_main_event: boolean;
  rounds: number;
  result?: string;
  winner?: string;
}
```

### Accessing Fight Cards

```bash
GET /api/events/{event_id}
```

Returns event details with embedded fight cards:
```json
{
  "data": {
    "id": "...",
    "title": "UFC 300",
    "date_start": "2024-04-13T00:00:00Z",
    "fights": [
      {
        "fighter_red": "Fighter A",
        "fighter_blue": "Fighter B",
        "weight_class": "Lightweight",
        "bout_order": 0,
        "is_main_event": true,
        "is_title_fight": true,
        "rounds": 5
      }
    ]
  }
}
```

## Troubleshooting

### Scraper Returns 0 Events

1. Check if the source is enabled:
   ```sql
   SELECT * FROM sources WHERE id = 'SOURCE_UUID';
   ```

2. Verify the sitemap URL is accessible:
   ```bash
   curl https://example.com/sitemap.xml
   ```

3. Check scrape logs:
   ```sql
   SELECT * FROM scrape_logs
   WHERE source_id = 'SOURCE_UUID'
   ORDER BY created_at DESC
   LIMIT 5;
   ```

### Anti-Bot Detection

If a scraper is being blocked:

1. Increase the rate limit in `scrape_config`
2. Verify User-Agent headers are realistic
3. Check if site requires additional headers (cookies, etc.)
4. Consider using a proxy service

### Fight Cards Not Appearing

1. Verify the scraper supports fight cards (currently only `scrape-ufc`)
2. Check if the event page has fight card data
3. Review CSS selectors for fight card extraction

## Best Practices

1. **Always respect robots.txt** - Check crawl delay and allowed paths
2. **Use realistic headers** - Mimic real browser requests
3. **Implement rate limiting** - Avoid overwhelming target servers
4. **Handle errors gracefully** - Log errors but don't stop scraping
5. **Deduplicate data** - Use `source_url` as unique identifier
6. **Monitor logs** - Check `scrape_logs` table regularly

## Monitoring

View recent scrape activity:

```sql
SELECT
  sl.created_at,
  s.name,
  sl.status,
  sl.events_found,
  sl.events_new,
  sl.events_updated,
  sl.errors
FROM scrape_logs sl
JOIN sources s ON s.id = sl.source_id
ORDER BY sl.created_at DESC
LIMIT 10;
```
