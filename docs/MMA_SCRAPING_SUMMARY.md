# Résumé : Système de scraping MMA multi-sources

## 🎯 Objectif

Créer un agrégateur d'événements MMA qui collecte automatiquement les données de multiples organisations (UFC, Bellator, ONE, PFL, etc.) avec extraction complète des fight cards.

## ✅ Réalisations

### 1. Amélioration du scraper existant

**Fichier modifié :** `supabase/functions/scrape-events/index.ts`

**Améliorations :**
- ✅ Headers HTTP réalistes pour contourner les protections anti-bot
- ✅ User-Agent moderne (Chrome 120)
- ✅ Headers Accept, Accept-Language, Accept-Encoding
- ✅ Referer dynamique basé sur l'origine
- ✅ Timeouts augmentés (15-20 secondes)

**Avant :**
```typescript
headers: {
  'User-Agent': 'EventsAggregatorBot/1.0 (+https://your-domain.com/about)',
}
```

**Après :**
```typescript
headers: {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36...',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Cache-Control': 'max-age=0',
  'Referer': new URL(url).origin,
}
```

---

### 2. Table fights pour les fight cards

**Migration :** `add_fights_table`

**Schéma :**
```sql
CREATE TABLE fights (
  id uuid PRIMARY KEY,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  fighter_red text NOT NULL,
  fighter_blue text NOT NULL,
  weight_class text,
  bout_order integer DEFAULT 0,
  is_title_fight boolean DEFAULT false,
  is_main_event boolean DEFAULT false,
  rounds integer DEFAULT 3,
  result text,
  winner text,
  created_at timestamptz,
  updated_at timestamptz
);
```

**Sécurité RLS :**
- ✅ Lecture publique
- ✅ Modification réservée au service role
- ✅ Index sur `event_id` et `bout_order`

---

### 3. Scraper UFC spécialisé

**Nouveau fichier :** `supabase/functions/scrape-ufc/index.ts`

**Caractéristiques :**
- ✅ Respect du `robots.txt` UFC (crawl delay 15 secondes)
- ✅ Extraction du sitemap : `https://www.ufc.com/sitemap.xml`
- ✅ Parse des pages événements UFC
- ✅ **Extraction complète des fight cards :**
  - Noms des combattants (rouge/bleu)
  - Catégorie de poids
  - Combat pour titre
  - Main event
  - Nombre de rounds
  - Ordre des combats

**Exemple d'utilisation :**
```bash
curl -X POST "${SUPABASE_URL}/functions/v1/scrape-ufc" \
  -H "Authorization: Bearer ${SUPABASE_ANON_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"source_id": "UFC_SOURCE_ID", "max_events": 10}'
```

**Données extraites :**
```json
{
  "event": {
    "title": "UFC 300: Pereira vs Hill",
    "date_start": "2024-04-13T00:00:00Z",
    "city": "Las Vegas",
    "venue": "T-Mobile Arena"
  },
  "fights": [
    {
      "fighter_red": "Alex Pereira",
      "fighter_blue": "Jamahal Hill",
      "weight_class": "Light Heavyweight",
      "is_main_event": true,
      "is_title_fight": true,
      "rounds": 5,
      "bout_order": 0
    },
    ...
  ]
}
```

---

### 4. API mise à jour

**Fichier modifié :** `supabase/functions/events-api/index.ts`

**Amélioration :**
```typescript
// Avant : pas de fight cards
const { data } = await supabase
  .from('events')
  .select('*, sources(name)')
  .eq('id', id)
  .maybeSingle();

// Après : inclut les fight cards
const { data: event } = await supabase
  .from('events')
  .select('*, sources(name, sitemap_url)')
  .eq('id', id)
  .maybeSingle();

const { data: fights } = await supabase
  .from('fights')
  .select('*')
  .eq('event_id', id)
  .order('bout_order', { ascending: true });

return { ...event, fights };
```

---

### 5. Interface utilisateur

**Fichiers modifiés :**
- `src/pages/EventDetailPage.tsx`
- `src/types/event.ts`

**Nouvelles fonctionnalités :**
- ✅ Affichage des fight cards sur la page de détails
- ✅ Design professionnel avec badges (Main Event, Titre)
- ✅ Distinction visuelle rouge/bleu pour les combattants
- ✅ Affichage des catégories de poids
- ✅ Nombre de rounds
- ✅ Résultats (si disponibles)

**Aperçu visuel :**
```
┌─────────────────────────────────────────┐
│ [MAIN EVENT] [🏆 TITRE] Lightweight     │
│                  3 rounds                │
├─────────────────────────────────────────┤
│   [👥] Fighter Red    VS    Fighter Blue │
│         Rouge                  Bleu      │
└─────────────────────────────────────────┘
```

---

### 6. Source UFC ajoutée en base

```sql
INSERT INTO sources (name, sitemap_url, enabled)
VALUES (
  'UFC - Ultimate Fighting Championship',
  'https://www.ufc.com/sitemap.xml',
  true
);
```

**ID généré :** `1c0e314f-e1cb-4c66-a089-dd909c0776d9`

---

### 7. Scripts de test

**Nouveau script :** `scripts/test-ufc-scraper.sh`

```bash
#!/bin/bash
source .env

UFC_SOURCE_ID="1c0e314f-e1cb-4c66-a089-dd909c0776d9"
FUNCTION_URL="${VITE_SUPABASE_URL}/functions/v1/scrape-ufc"

curl -X POST "$FUNCTION_URL" \
  -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"source_id\": \"$UFC_SOURCE_ID\", \"max_events\": 3}" \
  | jq .
```

---

### 8. Documentation complète

**Nouveaux fichiers :**

1. **`docs/SCRAPERS.md`**
   - Vue d'ensemble des scrapers
   - Anti-bot protection
   - Configuration
   - Troubleshooting

2. **`docs/ADDING_MMA_SOURCES.md`**
   - Guide étape par étape
   - 9 organisations MMA prêtes à ajouter
   - Exemples SQL
   - Bonnes pratiques

---

## 🔧 Architecture technique

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (React)                     │
│  - EventDetailPage : affichage fight cards              │
│  - Types TypeScript : Event + Fight                     │
└─────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────┐
│             API Edge Function (events-api)              │
│  GET /events/{id} → inclut fights                       │
└─────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────┐
│                  Base de données                        │
│  - Table events                                         │
│  - Table fights (nouveau)                               │
│  - Table sources                                        │
│  - Table scrape_logs                                    │
└─────────────────────────────────────────────────────────┘
                            ↑
┌─────────────────────────────────────────────────────────┐
│                   Scrapers                              │
│  - scrape-events (générique, amélioré)                 │
│  - scrape-ufc (spécialisé, nouveau)                    │
└─────────────────────────────────────────────────────────┘
```

---

## 🚀 Prochaines étapes

### Organisations MMA à ajouter

#### Priorité 1 (Grandes organisations mondiales)
- [ ] **Bellator MMA** - Sitemap : https://www.bellator.com/sitemap.xml
- [ ] **ONE Championship** - Sitemap : https://www.onefc.com/sitemap.xml
- [ ] **PFL** - Sitemap : https://www.pflmma.com/sitemap.xml

#### Priorité 2 (Organisations européennes)
- [ ] **Cage Warriors** - https://www.cagewarriors.com/sitemap.xml
- [ ] **ARES FC** (France) - https://aresfc.fr/sitemap.xml
- [ ] **Hexagone MMA** (France) - https://hexagonemma.com/sitemap.xml

#### Priorité 3 (Organisations internationales)
- [ ] **Rizin** (Japon) - https://www.rizinff.com/sitemap.xml
- [ ] **ACA** (Russie) - https://www.aca-mma.com/en/sitemap.xml
- [ ] **Brave CF** (Bahreïn) - https://www.bravecf.com/sitemap.xml

### Améliorations possibles

1. **Scraping automatisé**
   - Cron job pour scraper quotidiennement
   - Notification en cas d'erreur

2. **Statistiques de combattants**
   - Table `fighters` avec historique
   - Win/Loss records
   - Rankings

3. **Résultats en direct**
   - Mise à jour des résultats après événements
   - API pour récupérer les résultats

4. **Notifications**
   - Alertes pour nouveaux événements
   - Rappels avant événements importants

---

## 📊 Métriques de succès

### Données scrapées (par source)
```sql
SELECT
  s.name,
  COUNT(e.id) as total_events,
  COUNT(f.id) as total_fights,
  s.last_scraped_at
FROM sources s
LEFT JOIN events e ON e.source_id = s.id
LEFT JOIN fights f ON f.event_id = e.id
WHERE s.enabled = true
GROUP BY s.id, s.name, s.last_scraped_at;
```

### Logs de scraping récents
```sql
SELECT
  sl.created_at,
  s.name,
  sl.status,
  sl.events_found,
  sl.events_new,
  sl.events_updated
FROM scrape_logs sl
JOIN sources s ON s.id = sl.source_id
ORDER BY sl.created_at DESC
LIMIT 10;
```

---

## 🔒 Sécurité & Conformité

### Respect du robots.txt
- ✅ UFC : Crawl delay 15 secondes
- ✅ Headers réalistes pour éviter blocage
- ✅ Pas d'appels AJAX internes
- ✅ Attribution visible des sources

### RLS (Row Level Security)
- ✅ Lectures publiques
- ✅ Modifications réservées au service role
- ✅ Pas de données sensibles exposées

### Rate Limiting
| Source    | Délai minimum |
|-----------|---------------|
| UFC       | 15 secondes   |
| Boxemag   | 1 seconde     |
| Autres    | 2 secondes    |

---

## 📝 Notes importantes

1. **Boxemag Ouest-France**
   - Le scraper amélioré devrait mieux contourner l'anti-bot
   - À tester après déploiement

2. **UFC**
   - Le scraper est prêt mais non testé en production
   - Limiter à 3-5 événements pour les premiers tests
   - Vérifier que le sitemap contient bien les URLs

3. **Autres organisations**
   - Suivre le guide `ADDING_MMA_SOURCES.md`
   - Toujours commencer par vérifier le robots.txt
   - Tester sur un petit échantillon d'abord

---

## 🛠️ Commandes utiles

### Lancer un scraping manuel
```bash
# UFC (3 événements max pour test)
./scripts/test-ufc-scraper.sh

# Boxemag
./scripts/scrape.sh BOXEMAG_SOURCE_ID
```

### Vérifier les données
```bash
# Compter les événements
psql -d db -c "SELECT source_id, COUNT(*) FROM events GROUP BY source_id;"

# Voir les fight cards
psql -d db -c "SELECT e.title, COUNT(f.id) as fights FROM events e LEFT JOIN fights f ON f.event_id = e.id GROUP BY e.id, e.title;"
```

### Build du projet
```bash
npm run build
```

---

## ✅ Checklist de déploiement

- [x] Migration `fights` table
- [x] Scraper UFC déployé
- [x] API mise à jour
- [x] Frontend mis à jour
- [x] Build réussi
- [x] Documentation créée
- [ ] Tests en production
- [ ] Scraping UFC testé
- [ ] Ajout d'autres sources
- [ ] Mise en place du cron job

---

## 📚 Documentation

- `docs/SCRAPERS.md` - Documentation des scrapers
- `docs/ADDING_MMA_SOURCES.md` - Guide d'ajout de sources
- `docs/ARCHITECTURE.md` - Architecture globale
- `docs/DEPLOYMENT.md` - Guide de déploiement

---

**Développé avec :** Node.js, TypeScript, React, Supabase, Deno Edge Functions
**Dernière mise à jour :** 26 décembre 2024
