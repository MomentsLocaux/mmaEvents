# Stratégie de scraping Boxemag Ouest-France

## 🎯 Objectif

Collecter les événements MMA publiés sur **boxemag.ouest-france.fr** en respectant strictement les contraintes techniques et éthiques du site.

## ⚖️ Contraintes techniques

### Problème identifié

Boxemag bloque les requêtes automatiques sur les pages de listing (`/evenement/`) mais **autorise explicitement l'indexation via sitemap XML** selon leur `robots.txt`.

### Règles strictes à respecter

❌ **INTERDIT**
- Scraper les pages de listing `/evenement/`
- Utiliser la pagination ou le scroll
- Appeler des endpoints AJAX internes
- Contourner agressivement les protections anti-bot
- Utiliser un User-Agent générique (axios, node-fetch)

✅ **AUTORISÉ**
- Ingestion via sitemaps XML officiels
- Scraping des pages événement individuelles
- User-Agent de navigateur réaliste
- Rate limiting respectueux

---

## 📋 Stratégie imposée

### 1️⃣ Ingestion UNIQUEMENT via sitemap

**Sitemaps autorisés :**
```
https://boxemag.ouest-france.fr/sitemap_index.xml
https://boxemag.ouest-france.fr/sitemap-news.xml
```

**Processus :**

1. Charger `sitemap_index.xml`
2. Identifier les sitemaps liés aux événements
3. Extraire les URLs individuelles d'événements
4. Ne scraper QUE ces URLs

**Règle fondamentale :**
> Si une URL n'est pas présente dans un sitemap déclaré, elle ne doit pas être scrapée.

---

### 2️⃣ Scraping des pages événement individuelles

Pour chaque URL événement extraite du sitemap :

**Requête HTTP simple (GET) :**
- Headers réalistes de navigateur
- User-Agent Chrome moderne
- Timeout de 20 secondes max

**Données à extraire :**
- Titre de l'événement
- Image principale (`og:image` ou featured image)
- Date(s) de l'événement
- Lieu (si présent)
- Description éditoriale
- Catégories / tags
- URL source

**Sélecteurs CSS configurés :**
```json
{
  "title": "h1.entry-title, h1, .article-title",
  "description": ".entry-content, .article-content, [class*='content']",
  "image": ".wp-post-image, meta[property='og:image'], .featured-image img",
  "date": ".entry-date, time, .article-date, [class*='date']",
  "location": ".event-location, [class*='location'], [class*='lieu']",
  "city": ".event-city, [class*='city'], [class*='ville']",
  "category": ".category, [rel='category'], .article-category"
}
```

---

### 3️⃣ Contraintes techniques STRICTES

#### ⏱️ Rate Limiting

**Configuration actuelle : 8 secondes entre requêtes**

```json
{
  "rate_limit_ms": 8000
}
```

**Règles :**
- **1 requête toutes les 8 secondes minimum**
- **Aucune requête parallèle**
- Respect absolu du délai

#### 🧾 User-Agent obligatoire

```
Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36
```

**Headers complets :**
```typescript
{
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Cache-Control': 'max-age=0',
  'Referer': 'https://boxemag.ouest-france.fr'
}
```

---

### 4️⃣ Robustesse du parser

**Sélecteurs HTML tolérants**
- Multiple fallbacks pour chaque champ
- Gestion des pages partiellement vides
- Extraction via meta tags OpenGraph en fallback

**Gestion des erreurs**
- Logs clairs en cas d'échec de parsing
- Pas de retry agressif
- Erreurs individuelles n'arrêtent pas le scraping global

**Exemple de fallback pour le titre :**
```typescript
const title =
  $(config.selectors?.title || 'h1.entry-title, h1, .article-title').first().text().trim() ||
  $('meta[property="og:title"]').attr('content') ||
  '';
```

---

## 🎭 Données de démo

En parallèle du scraping réel, des données de démo sont disponibles pour débloquer l'UI.

### Source de démo

```sql
SELECT * FROM sources WHERE name = '🎭 DONNÉES DE DÉMO';
```

**Caractéristiques :**
- Source désactivée (`enabled = false`)
- 8 événements MMA réalistes
- 12 fight cards avec noms de combattants français
- Tous les événements préfixés `🎭 DÉMO -`
- Échelonnés de 15 à 90 jours dans le futur

### Objectifs des données de démo

1. Débloquer l'interface utilisateur
2. Tester les filtres et la navigation
3. Valider l'affichage des fight cards
4. Permettre le développement en parallèle du scraping

---

## 🚀 Utilisation

### Lancer le scraper Boxemag

```bash
./scripts/scrape-boxemag.sh
```

Ou manuellement :

```bash
curl -X POST "${SUPABASE_URL}/functions/v1/scrape-events" \
  -H "Authorization: Bearer ${SUPABASE_ANON_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"source_id": "0190c6af-761a-4498-be3d-eebd05a1fcc8"}'
```

### Injecter les données de démo

Les données de démo ont déjà été injectées. Pour vérifier :

```sql
SELECT COUNT(*) FROM events
WHERE source_id = (SELECT id FROM sources WHERE name = '🎭 DONNÉES DE DÉMO');
```

---

## 📊 Monitoring

### Vérifier les résultats du scraping

```sql
-- Nombre d'événements Boxemag scrapés
SELECT COUNT(*) FROM events
WHERE source_id = '0190c6af-761a-4498-be3d-eebd05a1fcc8';

-- Derniers événements scrapés
SELECT title, date_start, city, created_at
FROM events
WHERE source_id = '0190c6af-761a-4498-be3d-eebd05a1fcc8'
ORDER BY created_at DESC
LIMIT 10;

-- Logs de scraping
SELECT
  created_at,
  status,
  events_found,
  events_new,
  events_updated,
  errors
FROM scrape_logs
WHERE source_id = '0190c6af-761a-4498-be3d-eebd05a1fcc8'
ORDER BY created_at DESC
LIMIT 5;
```

### Comparer données réelles vs démo

```sql
SELECT
  s.name,
  s.enabled,
  COUNT(e.id) as total_events
FROM sources s
LEFT JOIN events e ON e.source_id = s.id
WHERE s.name IN ('Boxemag Ouest-France - Événements MMA', '🎭 DONNÉES DE DÉMO')
GROUP BY s.id, s.name, s.enabled;
```

---

## 🔍 Débogage

### Aucun événement trouvé

**Causes possibles :**

1. **Sitemap ne contient pas d'URLs d'événements**
   - Vérifier manuellement : `curl https://boxemag.ouest-france.fr/sitemap_index.xml`
   - Chercher des sitemaps spécifiques aux événements

2. **Sélecteurs CSS incorrects**
   - Inspecter une page événement manuellement
   - Ajuster les sélecteurs dans `scrape_config`

3. **Anti-bot trop restrictif**
   - Vérifier les logs pour les erreurs HTTP 403/429
   - Augmenter le rate limit si nécessaire

### Erreurs HTTP 403 (Forbidden)

**Solutions :**

1. Vérifier que le User-Agent est réaliste
2. Augmenter le rate limit à 10-15 secondes
3. Vérifier que l'URL provient bien du sitemap
4. S'assurer que les headers sont complets

### Parsing échoue

**Checklist :**

1. La page HTML est-elle complètement chargée ?
2. Les sélecteurs CSS correspondent-ils à la structure ?
3. Y a-t-il du contenu JavaScript qui charge dynamiquement ?
4. Les meta tags OpenGraph sont-ils présents ?

---

## 📈 Résultat attendu

### Critères de succès

- ✅ Le scraper rapporte **> 0 événements** depuis Boxemag
- ✅ Les événements proviennent **exclusivement du sitemap**
- ✅ L'application fonctionne même si le scraping est lent
- ✅ **Aucune tentative de contournement** anti-bot
- ✅ Les données de démo permettent de débloquer l'UI

### Métriques cibles

| Métrique                  | Cible           |
|---------------------------|-----------------|
| Événements scrapés/jour   | > 5             |
| Taux de succès parsing    | > 80%           |
| Erreurs HTTP 403          | 0               |
| Rate limit respecté       | 100%            |
| Temps moyen par événement | < 10 secondes   |

---

## 🛡️ Bonnes pratiques

### À FAIRE ✅

- Toujours vérifier que l'URL provient du sitemap
- Respecter le rate limit de 8 secondes minimum
- Logger clairement les erreurs
- Utiliser des fallbacks pour l'extraction
- Tester sur un petit échantillon d'abord

### À ÉVITER ❌

- Ne jamais scraper les pages de listing
- Ne jamais faire de requêtes parallèles
- Ne jamais ignorer les erreurs 403/429
- Ne jamais modifier le rate limit sans raison
- Ne jamais utiliser un User-Agent de bot

---

## 📝 Configuration en base

```sql
-- Voir la configuration actuelle
SELECT
  id,
  name,
  sitemap_url,
  enabled,
  scrape_config,
  last_scraped_at
FROM sources
WHERE name = 'Boxemag Ouest-France - Événements MMA';
```

**Configuration actuelle :**
```json
{
  "rate_limit_ms": 8000,
  "selectors": {
    "title": "h1.entry-title, h1, .article-title",
    "description": ".entry-content, .article-content, [class*='content']",
    "image": ".wp-post-image, meta[property='og:image'], .featured-image img",
    "date": ".entry-date, time, .article-date, [class*='date']",
    "location": ".event-location, [class*='location'], [class*='lieu']",
    "city": ".event-city, [class*='city'], [class*='ville']",
    "category": ".category, [rel='category'], .article-category"
  }
}
```

### Modifier la configuration

```sql
UPDATE sources
SET scrape_config = jsonb_set(
  scrape_config,
  '{rate_limit_ms}',
  '10000'
)
WHERE name = 'Boxemag Ouest-France - Événements MMA';
```

---

## 🔗 Ressources

- **Sitemap principal** : https://boxemag.ouest-france.fr/sitemap_index.xml
- **Sitemap news** : https://boxemag.ouest-france.fr/sitemap-news.xml
- **Robots.txt** : https://boxemag.ouest-france.fr/robots.txt
- **Script de test** : `scripts/scrape-boxemag.sh`
- **Edge Function** : `supabase/functions/scrape-events/index.ts`

---

## 📞 Support

En cas de problème :

1. Consulter les logs de scraping dans `scrape_logs`
2. Vérifier la configuration dans `sources`
3. Tester manuellement une URL du sitemap
4. Consulter `docs/SCRAPERS.md` pour plus de détails

---

**Dernière mise à jour :** 26 décembre 2024
**Responsable scraping :** Edge Function `scrape-events`
**Source ID Boxemag :** `0190c6af-761a-4498-be3d-eebd05a1fcc8`
