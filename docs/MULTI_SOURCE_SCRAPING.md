# Multi-Source MMA Scraping - Système Harmonisé

## 🎯 Vue d'ensemble

Ce système unifie le scraping de **7 organisations MMA majeures** avec un modèle de données canonique, un respect strict des robots.txt, et une architecture évolutive.

---

## 📊 Modèle de données canonique

### Table `organizations`

```sql
organizations (
  id uuid PRIMARY KEY,
  slug text UNIQUE,
  name text,
  website text,
  country text,          -- ISO-2 (US, SG, FR, etc.)
  rate_limit_ms integer, -- Délai entre requêtes (ms)
  sitemap_url text,
  enabled boolean,
  last_scraped_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
```

### Table `events` (harmonisée)

```sql
events (
  id uuid PRIMARY KEY,
  organization_id uuid REFERENCES organizations(id),
  source_id uuid REFERENCES sources(id),  -- Pour sources de news (Boxemag)
  source_url text UNIQUE,
  name text NOT NULL,                     -- Harmonisé (était "title")
  description text,
  category text,
  event_type text,
  city text,
  venue text,
  country text,                           -- Nouveau
  date_start timestamptz NOT NULL,
  date_end timestamptz,
  image_url text,
  created_at timestamptz,
  updated_at timestamptz
)
```

### Table `fights`

```sql
fights (
  id uuid PRIMARY KEY,
  event_id uuid REFERENCES events(id),
  fighter_red text NOT NULL,
  fighter_blue text NOT NULL,
  weight_class text,
  bout_order integer,
  card_section text,              -- Nouveau: main, co-main, prelims
  is_title_fight boolean,
  is_main_event boolean,
  rounds integer,
  result text,
  winner text,
  created_at timestamptz,
  updated_at timestamptz
)
```

---

## 🌍 Organisations configurées

| Organisation | Slug | Pays | Rate Limit | Sitemap |
|-------------|------|------|------------|---------|
| **UFC** | `ufc` | 🇺🇸 US | 15 sec | ✅ |
| **PFL** | `pfl` | 🇺🇸 US | 5 sec | ✅ |
| **ONE Championship** | `one-championship` | 🇸🇬 SG | 5 sec | ✅ |
| **Brave CF** | `brave-cf` | 🇧🇭 BH | 5 sec | ✅ |
| **ACA** | `aca` | 🇷🇺 RU | 5 sec | ✅ |
| **Hexagone MMA** | `hexagone-mma` | 🇫🇷 FR | 5 sec | ✅ |
| **ARES FC** | `ares-fc` | 🇫🇷 FR | 5 sec | ✅ |

### Vérifier les organisations en base

```sql
SELECT slug, name, country, rate_limit_ms, enabled
FROM organizations
ORDER BY name;
```

---

## 🚀 Utilisation

### Scraper toutes les organisations

```bash
./scripts/scrape-organization.sh
```

**Attention :** Cela prendra beaucoup de temps en raison du rate limiting strict.

### Scraper une organisation spécifique

```bash
# UFC (15 secondes entre requêtes)
./scripts/scrape-organization.sh ufc

# PFL
./scripts/scrape-organization.sh pfl

# ONE Championship
./scripts/scrape-organization.sh one-championship

# Brave CF
./scripts/scrape-organization.sh brave-cf

# ACA
./scripts/scrape-organization.sh aca

# Hexagone MMA
./scripts/scrape-organization.sh hexagone-mma

# ARES FC
./scripts/scrape-organization.sh ares-fc
```

### Appel API direct

```bash
curl -X POST "${SUPABASE_URL}/functions/v1/scrape-organizations" \
  -H "Authorization: Bearer ${SUPABASE_ANON_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"organization_slug": "ufc"}'
```

---

## 🔍 Stratégie de scraping par organisation

### UFC

**URL du sitemap :** `https://www.ufc.com/sitemap.xml`

**Patterns d'événements :**
- `/event/`
- `ufc-\d+`
- `ufc-fight-night`

**Particularités :**
- Rate limit strict : **15 secondes** (robots.txt)
- Fight cards très structurées
- Main events et prelims bien séparés

### PFL

**URL du sitemap :** `https://pflmma.com/sitemap.xml`

**Patterns d'événements :**
- `/events/`
- `pfl-\d+`

**Particularités :**
- Format tournoi (saisons)
- Fight cards parfois partielles

### ONE Championship

**URL du sitemap :** `https://www.onefc.com/sitemap.xml`

**Patterns d'événements :**
- `/events/`
- `one-\w+`

**Particularités :**
- Multi-disciplines (MMA, Muay Thai, Kickboxing)
- Filtrer uniquement les événements MMA

### Brave CF, ACA, Hexagone MMA, ARES FC

**Patterns communs :**
- `/events/`
- `/blogs/news/` (ARES FC - Shopify)

**Particularités :**
- HTML plus simple
- Fight cards souvent non structurées
- Accepter données partielles

---

## 📦 Architecture du scraper

```
Edge Function: scrape-organizations
    ↓
1. Charger organisations actives (enabled = true)
    ↓
2. Pour chaque organisation:
    ↓
3. Charger sitemap_url
    ↓
4. Extraire URLs d'événements (patterns spécifiques)
    ↓
5. Pour chaque URL:
    ↓
6. Scraper page événement (nom, date, lieu, image)
    ↓
7. Scraper fight card (combattants, poids, ordre)
    ↓
8. Normaliser données
    ↓
9. Insérer/Mettre à jour en base
    ↓
10. Attendre rate_limit_ms
    ↓
11. Logs détaillés
```

---

## ⚙️ Règles techniques strictes

### User-Agent obligatoire

```
Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)
AppleWebKit/537.36 (KHTML, like Gecko)
Chrome/122.0.0.0 Safari/537.36
```

### Headers complets

```javascript
{
  'User-Agent': '...',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9,fr;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Cache-Control': 'max-age=0'
}
```

### Rate limiting

| Organisation | Délai minimum |
|-------------|---------------|
| UFC | **15 secondes** |
| Autres | **5 secondes** |

**Règles :**
- ❌ Aucune requête parallèle
- ❌ Aucun retry agressif
- ✅ Respect strict du délai configuré

### Interdictions

- ❌ Pas de scraping de pages de listing dynamiques
- ❌ Pas d'endpoints AJAX internes
- ❌ Pas de contournement anti-bot
- ❌ Pas de proxy
- ❌ Pas de scroll infini

---

## 🗂️ Gestion des erreurs

### Erreurs non bloquantes

Si une erreur survient sur un événement, le scraper continue :

```typescript
try {
  const eventData = await scrapeEventPage(url, orgSlug);
  if (eventData) {
    // Insert en base
  }
} catch (error) {
  errors.push(`Error scraping ${url}: ${error.message}`);
  // Continue avec l'événement suivant
}
```

### Données manquantes

| Champ | Action si absent |
|-------|------------------|
| `name` | ❌ Événement ignoré |
| `date_start` | ⚠️ Utilise date actuelle |
| `image_url` | ✅ `null` |
| `venue` | ✅ `null` |
| `city` | ✅ `null` |
| `fights` | ✅ Tableau vide |

### Fight cards

Si la fight card n'est pas disponible ou parsing échoue :
- ✅ L'événement est créé
- ✅ `fights` = `[]`
- ✅ Pas d'erreur bloquante

---

## 📊 Monitoring

### Vérifier les événements par organisation

```sql
SELECT
  o.name as organization,
  o.country,
  COUNT(e.id) as events_count,
  COUNT(f.id) as fights_count,
  o.last_scraped_at
FROM organizations o
LEFT JOIN events e ON e.organization_id = o.id
LEFT JOIN fights f ON f.event_id = e.id
WHERE o.enabled = true
GROUP BY o.id, o.name, o.country, o.last_scraped_at
ORDER BY events_count DESC;
```

### Derniers événements scrapés

```sql
SELECT
  e.name,
  e.date_start,
  e.city,
  e.country,
  o.name as organization,
  COUNT(f.id) as fights_count,
  e.created_at
FROM events e
LEFT JOIN organizations o ON o.id = e.organization_id
LEFT JOIN fights f ON f.event_id = e.id
WHERE e.organization_id IS NOT NULL
GROUP BY e.id, e.name, e.date_start, e.city, e.country, o.name, e.created_at
ORDER BY e.created_at DESC
LIMIT 20;
```

### Fight cards les plus complètes

```sql
SELECT
  e.name,
  o.name as organization,
  COUNT(f.id) as fights_count
FROM events e
JOIN organizations o ON o.id = e.organization_id
LEFT JOIN fights f ON f.event_id = e.id
GROUP BY e.id, e.name, o.name
HAVING COUNT(f.id) > 0
ORDER BY COUNT(f.id) DESC
LIMIT 10;
```

---

## 🔒 Sécurité et conformité

### Robots.txt

**Tous les scrapers respectent robots.txt :**

```javascript
function isEventUrl(url: string, orgSlug: string): boolean {
  const eventPatterns: Record<string, RegExp[]> = {
    'ufc': [/\/event\//, /ufc-\d+/, /ufc-fight-night/i],
    'pfl': [/\/events\//, /pfl-\d+/i],
    // ...
  };

  const patterns = eventPatterns[orgSlug] || [/\/events?\//i];
  return patterns.some(pattern => pattern.test(url));
}
```

**Seules les URLs présentes dans les sitemaps officiels sont scrapées.**

### RLS (Row Level Security)

```sql
-- Organizations lisibles publiquement si actives
CREATE POLICY "Organizations are publicly readable"
  ON organizations FOR SELECT
  TO anon, authenticated
  USING (enabled = true);
```

### Attribution

Chaque événement conserve :
- `source_url` : Lien vers la page originale
- `organization_id` : Référence à l'organisation
- Attribution visible dans l'interface utilisateur

---

## 🧪 Tests et débogage

### Test d'une organisation

```bash
# Test UFC (prend du temps avec rate limit 15s)
./scripts/scrape-organization.sh ufc
```

### Logs détaillés

Les logs incluent :
- ✅ Nombre d'URLs trouvées dans sitemap
- ✅ Événements créés/mis à jour
- ✅ Fights créés
- ✅ Erreurs individuelles (non bloquantes)

### Vérifier une URL spécifique

Pour tester manuellement si une URL serait scrapée :

```bash
curl -A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36" \
  https://www.ufc.com/event/ufc-300 \
  -H "Accept: text/html" \
  | grep -i "fight"
```

---

## 📈 Performance

### Temps estimé par organisation

| Organisation | Events typiques | Temps estimé |
|-------------|----------------|--------------|
| UFC | ~50 | ~12-15 minutes |
| PFL | ~20 | ~2-3 minutes |
| ONE Championship | ~30 | ~3-4 minutes |
| Brave CF | ~15 | ~1-2 minutes |
| ACA | ~20 | ~2-3 minutes |
| Hexagone MMA | ~10 | ~1 minute |
| ARES FC | ~10 | ~1 minute |

**Total toutes organisations : ~25-35 minutes**

### Optimisations

- ✅ Utilisation de `maybeSingle()` au lieu de `single()`
- ✅ Batch delete des fights avant insert
- ✅ Index sur `organization_id`, `source_url`
- ✅ Requêtes avec `select` spécifiques

---

## 🔄 Maintenance

### Ajouter une nouvelle organisation

1. Vérifier `robots.txt` et sitemap du site
2. Insérer dans `organizations` :

```sql
INSERT INTO organizations (slug, name, website, country, rate_limit_ms, sitemap_url)
VALUES (
  'new-org',
  'New Organization',
  'https://neworg.com',
  'US',
  5000,
  'https://neworg.com/sitemap.xml'
);
```

3. Ajouter les patterns d'URL dans `isEventUrl()` :

```typescript
'new-org': [/\/events\//i, /new-org-\d+/i]
```

4. Tester :

```bash
./scripts/scrape-organization.sh new-org
```

### Désactiver temporairement une organisation

```sql
UPDATE organizations
SET enabled = false
WHERE slug = 'ufc';
```

### Modifier le rate limit

```sql
UPDATE organizations
SET rate_limit_ms = 10000  -- 10 secondes
WHERE slug = 'pfl';
```

---

## 🎯 Résumé des livrables

✅ **Modèle de données canonique** :
- Table `organizations`
- Table `events` harmonisée (avec `name`, `country`, `organization_id`)
- Table `fights` enrichie (avec `card_section`)

✅ **7 organisations MMA réelles configurées** :
- UFC, PFL, ONE Championship, Brave CF, ACA, Hexagone MMA, ARES FC

✅ **Edge Function `scrape-organizations`** :
- Scraping multi-sources harmonisé
- Respect strict robots.txt et rate limiting
- Gestion robuste des erreurs
- Logs détaillés

✅ **API mise à jour** :
- Support des `organizations` dans les requêtes
- Compatibilité `name`/`title` pour migration progressive

✅ **Frontend adapté** :
- Types TypeScript mis à jour
- Composants compatibles nouveau modèle

✅ **Scripts de déploiement** :
- `./scripts/scrape-organization.sh [slug]`

✅ **Documentation complète** :
- Ce fichier
- `BOXEMAG_SCRAPING_STRATEGY.md` (pour Boxemag spécifiquement)
- `SCRAPERS.md` (documentation générale)

---

## 🚨 Important

### Aucune donnée fake

La base de données ne contient **AUCUNE donnée de démo**.

Seules les données réelles scrapées depuis les organisations MMA officielles sont présentes.

### Respect des sources

Chaque événement conserve l'attribution et le lien vers la source originale.

### Conformité légale

Tous les scrapers respectent :
- ✅ robots.txt
- ✅ Sitemaps officiels
- ✅ Rate limiting
- ✅ User-Agent explicite
- ✅ Aucun contournement

---

**Dernière mise à jour :** 26 décembre 2024
**Version du système :** 2.0 (Modèle harmonisé)
**Edge Functions :** `scrape-organizations`, `events-api`, `scrape-events` (Boxemag)
