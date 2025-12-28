/*
  # Fix Security Issues

  1. Performance Improvements
    - Add missing index on scrape_logs.source_id foreign key
    - Remove unused indexes

  2. Policy Cleanup
    - Remove duplicate permissive policies across tables
    - Keep the broader policies that cover more roles

  3. RLS Security
    - Enable RLS on scrape_logs table

  4. Function Security
    - Fix search_path for trigger functions to prevent SQL injection
*/

-- =====================================================
-- 1. ADD MISSING INDEX FOR FOREIGN KEY
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_scrape_logs_source_id 
ON scrape_logs(source_id);

-- =====================================================
-- 2. DROP UNUSED INDEXES
-- =====================================================

DROP INDEX IF EXISTS idx_events_last_seen_at;
DROP INDEX IF EXISTS idx_events_search;
DROP INDEX IF EXISTS idx_fights_card_section;

-- =====================================================
-- 3. REMOVE DUPLICATE POLICIES
-- =====================================================

-- Drop narrower duplicate policies on events table
DROP POLICY IF EXISTS "Authenticated users can insert events" ON events;
DROP POLICY IF EXISTS "Authenticated users can update events" ON events;

-- Drop narrower duplicate policies on scrape_logs table
DROP POLICY IF EXISTS "Authenticated users can insert scrape logs" ON scrape_logs;
DROP POLICY IF EXISTS "Authenticated users can update scrape logs" ON scrape_logs;

-- Drop redundant ALL policy on sources (covered by specific policies)
DROP POLICY IF EXISTS "Authenticated users can manage sources" ON sources;

-- =====================================================
-- 4. ENABLE RLS ON SCRAPE_LOGS
-- =====================================================

ALTER TABLE scrape_logs ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 5. FIX FUNCTION SEARCH PATHS
-- =====================================================

-- Recreate update_updated_at_column with secure search_path
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Recreate update_organizations_updated_at with secure search_path
CREATE OR REPLACE FUNCTION update_organizations_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;