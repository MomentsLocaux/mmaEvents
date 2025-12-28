-- État actuel de la base de données
-- MMA Events Aggregator - Modèle canonique harmonisé
-- Date: 26 décembre 2024

-- ==============================================
-- ORGANISATIONS MMA CONFIGURÉES
-- ==============================================

SELECT
  slug,
  name,
  country,
  rate_limit_ms / 1000.0 as rate_limit_seconds,
  enabled,
  last_scraped_at,
  (SELECT COUNT(*) FROM events WHERE organization_id = o.id) as events_count
FROM organizations o
ORDER BY name;

/*
Résultat attendu:

slug              | name                              | country | rate_limit_seconds | enabled | events_count
------------------|-----------------------------------|---------|-------------------|---------|-------------
aca               | Absolute Championship Akhmat      | RU      | 5.0               | true    | 0
ares-fc           | ARES Fighting Championship        | FR      | 5.0               | true    | 0
brave-cf          | Brave Combat Federation           | BH      | 5.0               | true    | 0
hexagone-mma      | Hexagone MMA                      | FR      | 5.0               | true    | 0
one-championship  | ONE Championship                  | SG      | 5.0               | true    | 0
pfl               | Professional Fighters League      | US      | 5.0               | true    | 0
ufc               | Ultimate Fighting Championship    | US      | 15.0              | true    | 0
*/

-- ==============================================
-- SOURCES DE NEWS (Boxemag, etc.)
-- ==============================================

SELECT
  name,
  sitemap_url,
  enabled,
  last_scraped_at,
  (SELECT COUNT(*) FROM events WHERE source_id = s.id) as events_count,
  scrape_config->>'rate_limit_ms' as rate_limit_ms
FROM sources s
ORDER BY name;

/*
Résultat actuel:

name                                  | events_count | rate_limit_ms
--------------------------------------|--------------|---------------
Boxemag Ouest-France - Événements MMA | 26           | 8000
UFC - Ultimate Fighting Championship  | 0            | null
*/

-- ==============================================
-- RÉSUMÉ GLOBAL
-- ==============================================

SELECT
  'Organizations' as table_name,
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE enabled = true) as enabled_count
FROM organizations

UNION ALL

SELECT
  'Events (Organizations)',
  COUNT(*),
  COUNT(*) FILTER (WHERE date_start >= NOW())
FROM events
WHERE organization_id IS NOT NULL

UNION ALL

SELECT
  'Events (News Sources)',
  COUNT(*),
  COUNT(*) FILTER (WHERE date_start >= NOW())
FROM events
WHERE source_id IS NOT NULL

UNION ALL

SELECT
  'Fights',
  COUNT(*),
  COUNT(DISTINCT event_id)
FROM fights;

/*
Résultat actuel:

table_name               | total | enabled_count/future_count
-------------------------|-------|---------------------------
Organizations            | 7     | 7
Events (Organizations)   | 0     | 0
Events (News Sources)    | 26    | 0
Fights                   | 0     | 0
*/

-- ==============================================
-- ÉVÉNEMENTS LES PLUS RÉCENTS
-- ==============================================

SELECT
  e.name,
  e.date_start,
  e.city,
  e.country,
  COALESCE(o.name, s.name) as source,
  CASE
    WHEN e.organization_id IS NOT NULL THEN 'Organization'
    WHEN e.source_id IS NOT NULL THEN 'News Source'
  END as source_type,
  e.created_at
FROM events e
LEFT JOIN organizations o ON o.id = e.organization_id
LEFT JOIN sources s ON s.id = e.source_id
ORDER BY e.created_at DESC
LIMIT 10;

-- ==============================================
-- STRUCTURE DES TABLES
-- ==============================================

-- Table organizations
\d organizations

-- Table events
\d events

-- Table fights
\d fights

-- ==============================================
-- VÉRIFICATIONS D'INTÉGRITÉ
-- ==============================================

-- Événements sans organisation ni source (ne devrait pas exister)
SELECT COUNT(*) as orphaned_events
FROM events
WHERE organization_id IS NULL AND source_id IS NULL;

-- Fights sans événement (ne devrait pas exister)
SELECT COUNT(*) as orphaned_fights
FROM fights f
WHERE NOT EXISTS (SELECT 1 FROM events e WHERE e.id = f.event_id);

-- Événements futurs
SELECT COUNT(*) as future_events
FROM events
WHERE date_start >= NOW();

-- Événements passés
SELECT COUNT(*) as past_events
FROM events
WHERE date_start < NOW();

-- ==============================================
-- PRÊT POUR LE SCRAPING
-- ==============================================

-- Pour scraper toutes les organisations:
-- ./scripts/scrape-organization.sh

-- Pour scraper une organisation spécifique:
-- ./scripts/scrape-organization.sh ufc
-- ./scripts/scrape-organization.sh pfl
-- ./scripts/scrape-organization.sh one-championship
-- ./scripts/scrape-organization.sh brave-cf
-- ./scripts/scrape-organization.sh aca
-- ./scripts/scrape-organization.sh hexagone-mma
-- ./scripts/scrape-organization.sh ares-fc

-- Pour scraper Boxemag (source de news):
-- ./scripts/scrape-boxemag.sh
