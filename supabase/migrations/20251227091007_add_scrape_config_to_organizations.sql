/*
  # Add scrape_config to organizations table

  1. Changes
    - Add `scrape_config` JSONB column to organizations table
    - This allows organization-specific scraping configuration (selectors, rate limits, etc.)
    - Set default to empty JSON object
  
  2. Purpose
    - Enable per-organization scraping configuration
    - Support custom HTML selectors for different website structures
    - Allow flexible rate limiting and other scraping parameters
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'organizations' AND column_name = 'scrape_config'
  ) THEN
    ALTER TABLE organizations ADD COLUMN scrape_config JSONB DEFAULT '{}'::jsonb;
    COMMENT ON COLUMN organizations.scrape_config IS 'Organization-specific scraping configuration (rate_limit_ms, selectors, etc.)';
  END IF;
END $$;