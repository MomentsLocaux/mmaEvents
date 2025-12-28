# Guide d'ajout de nouvelles sources MMA

Ce guide explique comment ajouter de nouvelles organisations MMA à l'agrégateur d'événements.

## Vue d'ensemble

Pour ajouter une nouvelle source MMA, vous devez :

1. Vérifier le `robots.txt` et le sitemap de l'organisation
2. Ajouter la source dans la base de données
3. Choisir le scraper approprié (générique ou spécialisé)
4. Tester le scraping
5. Activer la source

## Étape 1 : Vérifier le robots.txt

Avant d'ajouter une source, vérifiez toujours son `robots.txt` :

```bash
curl https://www.example.com/robots.txt
```

Recherchez :
- Le **crawl-delay** (délai entre requêtes)
- Les **chemins autorisés/interdits**
- L'**URL du sitemap**

### Exemple : UFC

```
User-agent: *
Crawl-delay: 15
Sitemap: https://www.ufc.com/sitemap.xml
```

➡️ **Délai obligatoire de 15 secondes entre requêtes**

## Étape 2 : Ajouter la source en base

### SQL pour ajouter une source

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'Nom de l''organisation',
  'https://www.example.com/sitemap.xml',
  true,
  '{
    "rate_limit_ms": 15000,
    "selectors": {
      "title": "h1.event-title",
      "date": ".event-date",
      "location": ".event-location",
      "image": ".event-image img"
    }
  }'::jsonb
)
RETURNING id, name;
```

### Configuration des sélecteurs CSS

Les sélecteurs CSS permettent d'extraire les données des pages événements :

```json
{
  "selectors": {
    "title": "h1, .event-title",
    "description": ".event-description, .content",
    "image": ".featured-image img, meta[property='og:image']",
    "date": ".event-date, time",
    "city": ".event-city, .location",
    "venue": ".event-venue",
    "category": ".category, .event-type"
  },
  "rate_limit_ms": 2000
}
```

## Étape 3 : Choisir le scraper

### Option A : Scraper générique (`scrape-events`)

Utilisez le scraper générique pour les sources qui :
- Ont un sitemap standard
- Ne nécessitent pas d'extraction de fight cards
- Ont une structure HTML simple

**Avantages :**
- Pas de code supplémentaire
- Configuration via `scrape_config`
- Flexible

**Limitations :**
- Pas de support des fight cards
- Extraction basique uniquement

### Option B : Scraper spécialisé

Créez un scraper spécialisé pour :
- Extraire les fight cards complètes
- Gérer une structure HTML complexe
- Respecter des règles spécifiques (crawl delay élevé, etc.)

**Exemple : UFC**

Le scraper UFC (`scrape-ufc`) :
- Respecte le crawl delay de 15s
- Extrait les fight cards complètes
- Parse les détails de chaque combat

## Étape 4 : Organisations MMA à ajouter

### 🌍 Organisations mondiales

#### 1. Bellator MMA

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'Bellator MMA',
  'https://www.bellator.com/sitemap.xml',
  true,
  '{"rate_limit_ms": 2000}'::jsonb
);
```

**Type recommandé :** Scraper spécialisé (pour fight cards)

---

#### 2. ONE Championship

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'ONE Championship',
  'https://www.onefc.com/sitemap.xml',
  true,
  '{"rate_limit_ms": 2000}'::jsonb
);
```

**Type recommandé :** Scraper spécialisé (pour fight cards)

---

#### 3. PFL - Professional Fighters League

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'PFL - Professional Fighters League',
  'https://www.pflmma.com/sitemap.xml',
  true,
  '{"rate_limit_ms": 2000}'::jsonb
);
```

**Type recommandé :** Scraper spécialisé (format saison)

---

#### 4. Rizin Fighting Federation

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'Rizin Fighting Federation',
  'https://www.rizinff.com/sitemap.xml',
  true,
  '{"rate_limit_ms": 2000}'::jsonb
);
```

**Type recommandé :** Scraper générique ou spécialisé

---

#### 5. Cage Warriors

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'Cage Warriors',
  'https://www.cagewarriors.com/sitemap.xml',
  true,
  '{"rate_limit_ms": 2000}'::jsonb
);
```

**Type recommandé :** Scraper spécialisé

---

### 🇫🇷 Organisations françaises

#### 6. ARES Fighting Championship

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'ARES Fighting Championship',
  'https://aresfc.fr/sitemap.xml',
  true,
  '{
    "rate_limit_ms": 2000,
    "selectors": {
      "title": "h1",
      "date": ".event-date",
      "location": ".event-location"
    }
  }'::jsonb
);
```

**Type recommandé :** Scraper spécialisé (organisation française majeure)

---

#### 7. Hexagone MMA

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'Hexagone MMA',
  'https://hexagonemma.com/sitemap.xml',
  true,
  '{"rate_limit_ms": 2000}'::jsonb
);
```

**Type recommandé :** Scraper générique puis spécialisé si succès

---

#### 8. Brave Combat Federation

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'Brave Combat Federation',
  'https://www.bravecf.com/sitemap.xml',
  true,
  '{"rate_limit_ms": 2000}'::jsonb
);
```

---

#### 9. ACA - Absolute Championship Akhmat

```sql
INSERT INTO sources (id, name, sitemap_url, enabled, scrape_config)
VALUES (
  gen_random_uuid(),
  'ACA - Absolute Championship Akhmat',
  'https://www.aca-mma.com/en/sitemap.xml',
  true,
  '{"rate_limit_ms": 2000}'::jsonb
);
```

---

## Étape 5 : Tester le scraping

### Avec le scraper générique

```bash
# Récupérer l'ID de la source
psql -d your_db -c "SELECT id, name FROM sources WHERE name = 'Nom Organisation';"

# Lancer le scraping
./scripts/scrape.sh SOURCE_ID
```

### Avec le scraper UFC

```bash
# Modifier le script test-ufc-scraper.sh avec le bon ID
./scripts/test-ufc-scraper.sh
```

### Vérifier les résultats

```sql
-- Compter les événements scrapés
SELECT COUNT(*) FROM events WHERE source_id = 'SOURCE_ID';

-- Voir les derniers événements
SELECT title, date_start, city FROM events
WHERE source_id = 'SOURCE_ID'
ORDER BY date_start DESC
LIMIT 10;

-- Vérifier les logs de scraping
SELECT * FROM scrape_logs
WHERE source_id = 'SOURCE_ID'
ORDER BY created_at DESC
LIMIT 5;
```

## Étape 6 : Créer un scraper spécialisé (optionnel)

Si le scraper générique ne suffit pas, créez un scraper spécialisé :

### 1. Dupliquer le scraper UFC

```bash
cp supabase/functions/scrape-ufc/index.ts supabase/functions/scrape-bellator/index.ts
```

### 2. Adapter les sélecteurs CSS

Modifiez les sélecteurs pour correspondre à la structure HTML du site :

```typescript
// Exemple pour Bellator
const title = $('.event-header h1').first().text().trim();
const fighters = $('.bout-fighter-name').toArray().map(el => $(el).text().trim());
```

### 3. Ajuster le crawl delay

```typescript
const BELLATOR_CRAWL_DELAY_MS = 2000; // 2 secondes
```

### 4. Déployer la fonction

```bash
# Via l'outil Supabase ou API
```

## Bonnes pratiques

### ✅ À FAIRE

- Toujours vérifier `robots.txt`
- Respecter les crawl delays
- Utiliser des User-Agents réalistes
- Logger les erreurs dans `scrape_logs`
- Tester sur un petit échantillon d'abord
- Monitorer les performances

### ❌ À ÉVITER

- Ignorer le `robots.txt`
- Faire des requêtes trop rapides
- Scraper des données inutiles
- Oublier la gestion d'erreurs
- Ne pas dédupliquer les événements

## Débogage

### Problème : Aucun événement trouvé

```sql
-- Vérifier les erreurs
SELECT errors FROM scrape_logs
WHERE source_id = 'SOURCE_ID'
ORDER BY created_at DESC
LIMIT 1;
```

Solutions possibles :
1. Vérifier que le sitemap contient des URLs d'événements
2. Ajuster les sélecteurs CSS
3. Vérifier l'anti-bot (headers, rate limit)

### Problème : Fight cards non extraites

Vérifiez :
1. Le scraper utilisé supporte les fight cards
2. La structure HTML correspond aux sélecteurs
3. Les combats sont bien présents sur la page source

### Problème : Bloqué par anti-bot

Solutions :
1. Augmenter le rate limit
2. Améliorer les headers HTTP
3. Vérifier si un captcha est présent
4. Considérer un service proxy

## Support

Pour plus d'informations :
- Voir `docs/SCRAPERS.md`
- Voir `docs/ARCHITECTURE.md`
- Consulter les logs : `SELECT * FROM scrape_logs ORDER BY created_at DESC;`
