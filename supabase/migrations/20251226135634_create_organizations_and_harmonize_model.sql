/*
  # Création du modèle canonique harmonisé pour les organisations MMA

  ## Vue d'ensemble
  Cette migration crée le modèle de données canonique pour supporter plusieurs
  organisations MMA avec un schéma unifié pour événements et combats.

  ## Changements

  1. Nouvelle table `organizations`
     - `id` (uuid, primary key)
     - `name` (text, nom de l'organisation)
     - `slug` (text, unique, identifiant URL-friendly)
     - `website` (text, site officiel)
     - `country` (text, pays ISO-2)
     - `rate_limit_ms` (integer, délai entre requêtes)
     - `sitemap_url` (text, URL du sitemap)
     - `enabled` (boolean, actif/inactif)
     - `last_scraped_at` (timestamp)
     - `created_at`, `updated_at` (timestamps)

  2. Modifications table `events`
     - Ajoute `organization_id` (référence vers organizations)
     - Ajoute `country` (pays de l'événement)
     - Renomme `title` en `name` pour harmonisation
     - Garde `source_id` pour compatibilité avec sources de news (Boxemag)

  3. Modifications table `fights`
     - Ajoute `card_section` (main, co-main, prelims)

  4. Sécurité
     - RLS activé sur `organizations`
     - Politiques publiques en lecture pour les organisations actives

  ## Notes
  - `source_id` et `organization_id` sont tous deux nullable
  - Un événement peut venir d'une organisation (UFC, PFL) OU d'une source de news (Boxemag)
  - Les données existantes sont préservées
*/

-- Créer la table organizations
CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  website text,
  country text,
  rate_limit_ms integer DEFAULT 5000,
  sitemap_url text,
  enabled boolean DEFAULT true,
  last_scraped_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Activer RLS sur organizations
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Politique de lecture publique pour les organisations actives
CREATE POLICY "Organizations are publicly readable"
  ON organizations FOR SELECT
  TO anon, authenticated
  USING (enabled = true);

-- Index sur slug pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);
CREATE INDEX IF NOT EXISTS idx_organizations_enabled ON organizations(enabled);

-- Ajouter organization_id à events
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'organization_id'
  ) THEN
    ALTER TABLE events ADD COLUMN organization_id uuid REFERENCES organizations(id);
    CREATE INDEX idx_events_organization_id ON events(organization_id);
  END IF;
END $$;

-- Ajouter country à events
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'country'
  ) THEN
    ALTER TABLE events ADD COLUMN country text;
  END IF;
END $$;

-- Renommer title en name dans events (avec fallback pour compatibilité)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'title'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'name'
  ) THEN
    ALTER TABLE events RENAME COLUMN title TO name;
  END IF;
END $$;

-- Ajouter card_section à fights
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'fights' AND column_name = 'card_section'
  ) THEN
    ALTER TABLE fights ADD COLUMN card_section text;
    COMMENT ON COLUMN fights.card_section IS 'Section de la carte: main, co-main, prelims';
  END IF;
END $$;

-- Créer un index sur card_section pour filtrage
CREATE INDEX IF NOT EXISTS idx_fights_card_section ON fights(card_section);

-- Fonction de mise à jour du updated_at pour organizations
CREATE OR REPLACE FUNCTION update_organizations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger pour organizations
DROP TRIGGER IF EXISTS organizations_updated_at_trigger ON organizations;
CREATE TRIGGER organizations_updated_at_trigger
  BEFORE UPDATE ON organizations
  FOR EACH ROW
  EXECUTE FUNCTION update_organizations_updated_at();
