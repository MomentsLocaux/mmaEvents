/*
  # Add Fights Table for Fight Cards

  ## Overview
  This migration creates a `fights` table to store individual fight/bout information
  from MMA events (UFC, Bellator, etc.). Each fight belongs to a parent event.

  ## New Tables
  
  ### `fights`
  Stores individual fights/bouts from combat sports events.
  
  | Column          | Type      | Description                                      |
  |-----------------|-----------|--------------------------------------------------|
  | id              | uuid      | Primary key                                      |
  | event_id        | uuid      | Foreign key to events table                      |
  | fighter_red     | text      | Name of red corner fighter                       |
  | fighter_blue    | text      | Name of blue corner fighter                      |
  | weight_class    | text      | Weight category (e.g., "Lightweight")           |
  | bout_order      | integer   | Position in the fight card (1=first, etc.)      |
  | is_title_fight  | boolean   | Whether this is a championship bout             |
  | is_main_event   | boolean   | Whether this is the main event                  |
  | rounds          | integer   | Scheduled number of rounds                       |
  | result          | text      | Fight outcome (e.g., "KO", "Decision", null)    |
  | winner          | text      | Name of winning fighter (null if not finished)  |
  | created_at      | timestamp | Record creation timestamp                        |
  | updated_at      | timestamp | Last update timestamp                            |

  ## Security
  
  1. Enable RLS on `fights` table
  2. Add policy for public read access (fights data is public information)
  3. No insert/update policies - only backend edge functions can modify
  
  ## Notes
  
  - Fights are always associated with an event via `event_id`
  - `bout_order` determines the order fights appear on the card
  - `is_main_event` should only be true for one fight per event
  - `result` and `winner` are null for upcoming/unfinished fights
*/

-- Create fights table
CREATE TABLE IF NOT EXISTS fights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  fighter_red text NOT NULL,
  fighter_blue text NOT NULL,
  weight_class text,
  bout_order integer DEFAULT 0,
  is_title_fight boolean DEFAULT false,
  is_main_event boolean DEFAULT false,
  rounds integer DEFAULT 3,
  result text,
  winner text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create index for faster event lookups
CREATE INDEX IF NOT EXISTS idx_fights_event_id ON fights(event_id);

-- Create index for bout order
CREATE INDEX IF NOT EXISTS idx_fights_bout_order ON fights(event_id, bout_order);

-- Enable RLS
ALTER TABLE fights ENABLE ROW LEVEL SECURITY;

-- Public read access policy
CREATE POLICY "Fights are publicly readable"
  ON fights
  FOR SELECT
  TO public
  USING (true);

-- Only service role can insert fights
CREATE POLICY "Service role can insert fights"
  ON fights
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Only service role can update fights
CREATE POLICY "Service role can update fights"
  ON fights
  FOR UPDATE
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Only service role can delete fights
CREATE POLICY "Service role can delete fights"
  ON fights
  FOR DELETE
  TO service_role
  USING (true);