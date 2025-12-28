/*
  # Add scrape_config column to sources table

  ## Overview
  This migration adds a `scrape_config` JSONB column to the `sources` table
  to store source-specific scraping configuration like rate limiting, CSS selectors,
  and other parsing rules.

  ## Changes
  
  1. Add `scrape_config` JSONB column to `sources` table
  2. Set default value to empty object
  3. Add helpful comment explaining the column usage

  ## Configuration Format
  
  The `scrape_config` column stores JSON with the following structure:
  
  ```json
  {
    "rate_limit_ms": 5000,
    "selectors": {
      "title": "h1.event-title",
      "description": ".event-description",
      "image": ".featured-image img",
      "date": ".event-date",
      "location": ".event-location",
      "city": ".event-city",
      "category": ".event-category"
    }
  }
  ```

  ## Notes
  
  - Rate limit is in milliseconds
  - Selectors are CSS selectors for parsing HTML
  - Both fields are optional with sensible defaults in the scraper
*/

-- Add scrape_config column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sources' AND column_name = 'scrape_config'
  ) THEN
    ALTER TABLE sources ADD COLUMN scrape_config jsonb DEFAULT '{}'::jsonb;
    
    COMMENT ON COLUMN sources.scrape_config IS 'Source-specific scraping configuration (rate_limit_ms, selectors, etc.)';
  END IF;
END $$;
