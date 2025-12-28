# Architecture Technique

## Vue d'ensemble

Cette application est une plateforme d'agrégation d'événements construite avec une architecture moderne séparant clairement les responsabilités :

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (React)                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │  Liste   │  │  Détail  │  │Calendrier│  │  À propos│   │
│  │ Événements│  │Événement│  │          │  │          │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
│                        ↓                                     │
│                TanStack Query (cache)                        │
└─────────────────────────────────────────────────────────────┘
                           ↓ HTTP
┌─────────────────────────────────────────────────────────────┐
│              Supabase Edge Functions (API)                   │
│  ┌──────────────────────┐  ┌──────────────────────┐        │
│  │   events-api         │  │   scrape-events      │        │
│  │  GET /events         │  │  POST /scrape-events │        │
│  │  GET /events/:id     │  │  (Service Role)      │        │
│  │  GET /filters        │  │                      │        │
│  └──────────────────────┘  └──────────────────────┘        │
└─────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────┐
│              Supabase PostgreSQL Database                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                 │
│  │ sources  │  │  events  │  │scrape_logs│                 │
│  └──────────┘  └──────────┘  └──────────┘                 │
│                    RLS activé                                │
└─────────────────────────────────────────────────────────────┘
                           ↑
                    ┌──────────────┐
                    │External Sites│
                    │  (WordPress) │
                    └──────────────┘
```

## Composants Principaux

### 1. Frontend (React + Vite)

**Responsabilités :**
- Interface utilisateur responsive
- Gestion de l'état local et navigation
- Communication avec l'API
- Mise en cache des données

**Technologies :**
- React 18 (UI)
- TypeScript (type safety)
- TailwindCSS (styling)
- React Router (routing)
- TanStack Query (data fetching & caching)
- date-fns (dates)

**Structure :**
```
src/
├── components/       # Composants réutilisables
├── pages/           # Pages (routes)
├── lib/             # Utilitaires (API client)
├── types/           # Types TypeScript
└── App.tsx          # Configuration routing
```

### 2. API Layer (Supabase Edge Functions)

#### events-api
**Responsabilités :**
- Exposer les événements via REST
- Gérer les filtres et la pagination
- Fournir les métadonnées pour les filtres

**Endpoints :**
- `GET /events` - Liste paginée avec filtres
- `GET /events/:id` - Détail d'un événement
- `GET /filters` - Valeurs disponibles pour filtres

**Sécurité :**
- Accès public (anon key)
- RLS PostgreSQL en backend
- Rate limiting Supabase

#### scrape-events
**Responsabilités :**
- Orchestration du scraping
- Extraction des URLs depuis sitemaps
- Scraping des pages événements
- Normalisation et upsert en base
- Logging des opérations

**Workflow :**
1. Reçoit source_id en POST
2. Vérifie que la source est enabled
3. Crée un log de scraping
4. Extrait les URLs depuis sitemap_index.xml
5. Pour chaque URL :
   - Vérifie si existe déjà
   - Scrape la page
   - Extrait : titre, date, lieu, image, description
   - Insère ou met à jour
   - Attend 1 seconde (rate limit)
6. Met à jour le log avec statistiques
7. Retourne le résumé

**Sécurité :**
- Service Role Key uniquement
- User-Agent explicite
- Respect robots.txt (responsabilité développeur)
- Rate limiting configurable par source

### 3. Data Layer (PostgreSQL)

#### Table: sources
Stocke les sources de données à scraper.

**Colonnes :**
- id (uuid, pk)
- name (text) - Nom affichable
- sitemap_url (text, unique) - URL du sitemap
- enabled (boolean) - Actif/inactif
- last_scraped_at (timestamptz) - Dernière collecte
- created_at, updated_at

**RLS :**
- SELECT : public (si enabled=true)

#### Table: events
Stocke les événements collectés.

**Colonnes :**
- id (uuid, pk)
- source_id (uuid, fk → sources)
- source_url (text, unique) - Prévient les doublons
- title, description
- category, event_type
- city, venue
- date_start, date_end
- image_url
- published_at, last_seen_at
- created_at, updated_at

**Indexes :**
- source_url (unique)
- date_start, city, category, event_type

**RLS :**
- SELECT : public

#### Table: scrape_logs
Journal des opérations de scraping.

**Colonnes :**
- id (uuid, pk)
- source_id (uuid, fk → sources)
- started_at, completed_at
- events_found, events_new, events_updated
- errors (jsonb)
- status (text) - running, completed, failed
- created_at

**RLS :**
- SELECT : authenticated

## Flux de Données

### Scraping Flow
```
1. CRON/Webhook → POST /scrape-events
                    ↓
2. Edge Function lit sources (enabled=true)
                    ↓
3. Fetch sitemap_index.xml
                    ↓
4. Parse XML → extraire URLs
                    ↓
5. Pour chaque URL:
   - Fetch HTML
   - Parse avec Cheerio
   - Extraire données
   - Normaliser
   - Upsert en DB
                    ↓
6. Update scrape_logs
                    ↓
7. Return stats
```

### User Query Flow
```
1. User visite la page
                ↓
2. TanStack Query → GET /events-api/events?filters
                ↓
3. Edge Function → PostgreSQL query avec RLS
                ↓
4. Return JSON
                ↓
5. TanStack Query cache (5min)
                ↓
6. React render
```

## Patterns Architecturaux

### 1. Separation of Concerns
- Frontend : présentation & UX uniquement
- API : logique métier & validation
- Database : persistance & sécurité (RLS)

### 2. Single Source of Truth
- PostgreSQL est la source unique
- Pas de cache côté serveur (edge functions stateless)
- Cache côté client géré par TanStack Query

### 3. Security by Design
- RLS sur toutes les tables
- Service Role key isolée dans scraping
- Anon key pour lecture publique
- Pas d'exposition de données sensibles

### 4. Resilience
- Rate limiting intégré au scraping
- Gestion d'erreurs granulaire
- Logging complet des opérations
- Retry logic dans TanStack Query

### 5. Performance
- Indexes sur colonnes fréquemment filtrées
- Pagination côté serveur
- Cache client (5 min)
- Lazy loading des images

## Scalabilité

### Limitations actuelles
- Scraping synchrone (bloquant)
- Pas de queue pour grandes volumes
- Edge Functions timeout (10min max)

### Optimisations possibles
1. **Queue système** : Background jobs pour scraping async
2. **Incremental scraping** : Scraper uniquement nouvelles URLs
3. **CDN** : Cache au niveau CDN pour API reads
4. **Full-text search** : PostgreSQL tsvector pour recherche
5. **Partitioning** : Par date pour gros volumes

## Monitoring

### Métriques à suivre
- Nombre d'événements par source
- Taux de succès du scraping
- Temps de réponse API
- Erreurs de parsing
- Croissance de la base

### Outils recommandés
- Supabase Dashboard (logs, performance)
- Sentry (error tracking)
- Plausible/Umami (analytics privacy-friendly)

## Conformité & Légal

### Bonnes pratiques implémentées
- User-Agent explicite avec contact
- Rate limiting (1 req/sec max)
- Attribution de la source
- Lien vers page originale
- Pas de duplication HTML complète
- Respect structure robots.txt (manuel)

### À documenter
- Politique de scraping
- Contact pour opt-out
- Conditions d'utilisation
- Mentions légales

## Déploiement

Voir [DEPLOYMENT.md](./DEPLOYMENT.md) pour les instructions détaillées.

## Maintenance

### Tâches régulières
- Monitoring des logs de scraping
- Vérification des sources désactivées
- Cleanup des événements passés
- Mise à jour des sélecteurs (si changement HTML)
- Review des performances

### Updates des sélecteurs
Si un site change sa structure HTML :
1. Identifier la source concernée
2. Scraper manuellement 2-3 pages test
3. Mettre à jour les sélecteurs dans scrape-events
4. Tester sur environment de staging
5. Déployer
6. Re-scraper la source
