/*
  # Create promoters table

  1. New Tables
    - `promoters`
      - `id` (uuid, primary key)
      - `name` (text, unique) - Name of the promoter organization
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
  
  2. Security
    - Enable RLS on `promoters` table
    - Add policy for public read access
  
  3. Initial Data
    - Insert existing promoters found in scraped data
*/

CREATE TABLE IF NOT EXISTS promoters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE promoters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Promoters are viewable by everyone"
  ON promoters FOR SELECT
  USING (true);

INSERT INTO promoters (name) VALUES
  ('UFC'),
  ('ONE Championship'),
  ('PFL MMA'),
  ('Matchroom'),
  ('GLORY'),
  ('KSW'),
  ('HEXAGONE MMA'),
  ('ARES FC'),
  ('AEC'),
  ('TOP RANK'),
  ('Turki Alalshikh')
ON CONFLICT (name) DO NOTHING;
