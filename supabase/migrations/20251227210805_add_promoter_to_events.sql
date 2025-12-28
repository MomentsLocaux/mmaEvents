/*
  # Add promoter field to events table

  1. Changes
    - Add `promoter` column to store the event organization name (e.g., UFC, ONE Championship, PFL)
    - This is separate from `organization_id` which represents the data source (e.g., BoxeMag)
  
  2. Notes
    - The promoter field stores the actual organization running the event
    - It's extracted from the event page metadata
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'promoter'
  ) THEN
    ALTER TABLE events ADD COLUMN promoter text;
  END IF;
END $$;
