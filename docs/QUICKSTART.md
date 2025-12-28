# Guide de Démarrage Rapide

Ce guide vous permet de lancer l'application en moins de 10 minutes.

## 1. Cloner et Installer (2 min)

```bash
# Cloner le projet
git clone <your-repo>
cd <project-folder>

# Installer les dépendances
npm install
```

## 2. Configuration Supabase (3 min)

### 2.1 Créer un projet

1. Aller sur [supabase.com](https://supabase.com)
2. Créer un nouveau projet
3. Noter votre **Project URL** et **Anon Key**

### 2.2 Configurer l'environnement

Copier `.env.example` vers `.env` :

```bash
cp .env.example .env
```

Éditer `.env` avec vos credentials :

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGc...
```

### 2.3 Vérifier les tables

Les tables devraient déjà être créées. Vérifiez dans **Supabase Dashboard → Table Editor** :
- ✓ sources
- ✓ events
- ✓ scrape_logs

### 2.4 Vérifier les Edge Functions

Dans **Supabase Dashboard → Edge Functions** :
- ✓ scrape-events
- ✓ events-api

## 3. Ajouter des Données de Test (2 min)

### Option A : Données fictives (recommandé pour test)

Dans **Supabase → SQL Editor**, exécuter :

```sql
-- Créer une source de test
INSERT INTO sources (name, sitemap_url, enabled)
VALUES ('Source Test', 'https://example.com/sitemap.xml', true);

-- Récupérer l'ID
SELECT id FROM sources WHERE name = 'Source Test';

-- Insérer des événements de test (remplacer YOUR-SOURCE-ID)
INSERT INTO events (source_id, source_url, title, description, event_type, city, date_start, image_url)
VALUES
  ('YOUR-SOURCE-ID', 'https://example.com/event1', 'Concert de Jazz', 'Super concert', 'concert', 'Paris', NOW() + INTERVAL '5 days', 'https://images.pexels.com/photos/1047442/pexels-photo-1047442.jpeg'),
  ('YOUR-SOURCE-ID', 'https://example.com/event2', 'Match de Football', 'Grande rencontre', 'sport', 'Lyon', NOW() + INTERVAL '7 days', 'https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg'),
  ('YOUR-SOURCE-ID', 'https://example.com/event3', 'Exposition Art', 'Œuvres magnifiques', 'exposition', 'Paris', NOW() + INTERVAL '10 days', 'https://images.pexels.com/photos/1194420/pexels-photo-1194420.jpeg');
```

Voir `docs/sample-data.sql` pour plus d'exemples.

### Option B : Scraper un vrai site (avancé)

```sql
-- Ajouter une vraie source WordPress
INSERT INTO sources (name, sitemap_url, enabled)
VALUES ('Mon Site', 'https://monsite.com/sitemap_index.xml', true);
```

Puis déclencher le scraping (voir étape 5).

## 4. Lancer l'Application (1 min)

```bash
npm run dev
```

Ouvrir http://localhost:5173

Vous devriez voir :
- ✅ Page d'accueil avec la liste des événements
- ✅ Filtres fonctionnels (villes, catégories, etc.)
- ✅ Barre de navigation
- ✅ Vue calendrier
- ✅ Page à propos

## 5. Tester le Scraping (optionnel)

Si vous avez ajouté une vraie source :

```bash
# Récupérer l'ID de la source
# Dans Supabase SQL Editor :
SELECT id, name FROM sources;

# Lancer le scraping
./scripts/scrape.sh <source-id>

# Ou manuellement :
curl -X POST https://xxxxx.supabase.co/functions/v1/scrape-events \
  -H "Content-Type: application/json" \
  -d '{"source_id": "uuid-ici"}'
```

## 6. Build de Production

```bash
npm run build
```

Les fichiers optimisés sont dans `dist/`.

## Prochaines Étapes

### Pour le développement

1. **Personnaliser le design** : Modifier les composants dans `src/components/`
2. **Ajouter des filtres** : Éditer `src/components/Filters.tsx`
3. **Modifier les sélecteurs** : Edge Function `scrape-events` → fonction `scrapeEventPage`

### Pour la production

1. **Déployer le frontend** : Voir [DEPLOYMENT.md](./DEPLOYMENT.md)
2. **Configurer le CRON** : Automatiser le scraping quotidien
3. **Ajouter des sources** : Insérer dans la table `sources`
4. **Monitoring** : Suivre les logs dans Supabase Dashboard

## Commandes Utiles

```bash
# Développement
npm run dev              # Lance le dev server
npm run build            # Build de production
npm run preview          # Preview du build
npm run lint             # Vérifier le code
npm run typecheck        # Vérifier les types

# Base de données (dans Supabase SQL Editor)
SELECT COUNT(*) FROM events WHERE date_start > NOW();  # Événements à venir
SELECT * FROM scrape_logs ORDER BY started_at DESC LIMIT 5;  # Derniers scrapes
```

## Troubleshooting Rapide

### Erreur : "Failed to fetch"

➡️ Vérifier que les Edge Functions sont déployées dans Supabase

### Aucun événement ne s'affiche

➡️ Vérifier : `SELECT COUNT(*) FROM events WHERE date_start > NOW()`

### Les filtres ne fonctionnent pas

➡️ Vérifier que des événements ont des valeurs pour city, category, etc.

### Images ne s'affichent pas

➡️ Les URLs d'images doivent être complètes (pas relatives)

## Support

- 📖 Documentation complète : [README.md](../README.md)
- 🏗️ Architecture : [ARCHITECTURE.md](./ARCHITECTURE.md)
- 🚀 Déploiement : [DEPLOYMENT.md](./DEPLOYMENT.md)

## Checklist de Vérification

Avant de déployer en production :

- [ ] Variables d'environnement configurées
- [ ] Au moins une source active
- [ ] Événements visibles dans la liste
- [ ] Filtres fonctionnels
- [ ] Page détail accessible
- [ ] Vue calendrier opérationnelle
- [ ] Build réussi (`npm run build`)
- [ ] RLS testé (public peut lire, pas écrire)
- [ ] Edge Functions testées
- [ ] Documentation à jour

Bon développement ! 🚀
