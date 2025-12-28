/*
  # Fix scrape_logs table to support organizations

  1. Changes
    - Add `organization_id` column to scrape_logs table
    - Make `source_id` nullable (already nullable)
    - Add index on organization_id

  2. Notes
    - Scrape logs can now track scraping for both sources and organizations
    - Either source_id OR organization_id should be set, but not both
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'scrape_logs' AND column_name = 'organization_id'
  ) THEN
    ALTER TABLE scrape_logs ADD COLUMN organization_id uuid REFERENCES organizations(id);
    CREATE INDEX idx_scrape_logs_organization_id ON scrape_logs(organization_id);
  END IF;
END $$;
