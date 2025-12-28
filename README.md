# Plateforme d'Agrégation d'Événements

Une application web complète pour l'agrégation et l'affichage d'événements publics issus de sites WordPress via leurs sitemaps XML.

## Architecture

### Stack Technique

**Frontend**
- React 18 avec TypeScript
- Vite (build tool)
- TailwindCSS pour le styling
- React Router pour la navigation
- TanStack Query pour la gestion des données
- date-fns pour la manipulation des dates
- Lucide React pour les icônes

**Backend**
- Supabase (PostgreSQL + Edge Functions)
- Edge Functions pour le scraping et l'API
- Axios + Cheerio pour le web scraping

### Structure du Projet

```
src/
├── components/          # Composants UI réutilisables
│   ├── Layout.tsx      # Layout principal avec navigation
│   ├── EventCard.tsx   # Carte d'événement
│   ├── Filters.tsx     # Composant de filtres
│   └── EventCardSkeleton.tsx  # Loading state
├── pages/              # Pages principales
│   ├── EventsListPage.tsx     # Liste d'événements avec filtres
│   ├── EventDetailPage.tsx    # Détail d'un événement
│   ├── CalendarPage.tsx       # Vue calendrier
│   └── AboutPage.tsx          # Page à propos
├── lib/
│   └── api.ts          # Client API
├── types/
│   └── event.ts        # Types TypeScript
└── App.tsx             # Configuration du routing
```

## Base de Données

### Tables

**sources**
- Stocke les sources de données (sites WordPress)
- Champs : id, name, sitemap_url, enabled, last_scraped_at

**events**
- Stocke les événements collectés
- Champs : id, source_id, source_url (unique), title, description, category, event_type, city, venue, date_start, date_end, image_url, published_at, last_seen_at

**scrape_logs**
- Journal des opérations de scraping
- Champs : id, source_id, started_at, completed_at, events_found, events_new, events_updated, errors, status

### Sécurité

- Row Level Security (RLS) activé sur toutes les tables
- Accès en lecture publique pour les événements
- Opérations de scraping via service role uniquement

## Edge Functions

### scrape-events
Service de scraping qui :
1. Lit les sitemaps XML des sources configurées
2. Extrait les URLs d'événements
3. Scrape chaque page d'événement
4. Normalise et insère/met à jour les données
5. Log toutes les opérations

**Utilisation :**
```bash
curl -X POST ${SUPABASE_URL}/functions/v1/scrape-events \
  -H "Content-Type: application/json" \
  -d '{"source_id": "uuid-de-la-source"}'
```

**Respect des bonnes pratiques :**
- User-Agent explicite
- Rate limiting (1 req/sec)
- Respect du robots.txt
- Attribution de la source

### events-api
API REST pour récupérer les événements :

**Endpoints :**

`GET /events-api/events` - Liste des événements avec filtres
- Paramètres : date_from, date_to, city, category, event_type, search, limit, offset

`GET /events-api/events/:id` - Détail d'un événement

`GET /events-api/filters` - Liste des valeurs disponibles pour les filtres

## Fonctionnalités

### Page principale (/)
- Grille responsive d'événements (3/2/1 colonnes)
- Filtres sidebar (desktop) / drawer (mobile)
- Recherche texte
- Filtres par : ville, catégorie, type, dates
- Pagination
- Loading skeletons

### Page détail (/events/:id)
- Image hero
- Informations complètes
- Encadré source avec lien vers le site original

### Vue calendrier (/calendar)
- Calendrier mensuel
- Nombre d'événements par jour
- Navigation mois par mois
- Clic sur un jour → filtre la liste

### Page à propos (/about)
- Présentation de la plateforme
- Liste des sources actives
- Mentions de conformité

## Installation et Développement

### Prérequis
- Node.js 20+
- Compte Supabase

### Installation

```bash
npm install
```

### Configuration

Créer un fichier `.env` :
```env
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### Développement

```bash
npm run dev
```

### Build

```bash
npm run build
```

## Utilisation

### Ajouter une source d'événements

1. Insérer une nouvelle source dans la table `sources` :

```sql
INSERT INTO sources (name, sitemap_url, enabled)
VALUES (
  'Mon Site Événements',
  'https://monsite.com/sitemap_index.xml',
  true
);
```

2. Lancer le scraping :

```bash
curl -X POST ${SUPABASE_URL}/functions/v1/scrape-events \
  -H "Content-Type: application/json" \
  -d '{"source_id": "uuid-de-la-source"}'
```

### Configuration du scraping automatique

Pour automatiser le scraping quotidien, configurer un webhook ou un cron job qui appelle l'Edge Function `scrape-events` pour chaque source active.

## Conformité

Cette plateforme respecte les bonnes pratiques de scraping :

- ✅ Respect du robots.txt
- ✅ Attribution visible de la source
- ✅ Pas de duplication de contenu complet
- ✅ User-Agent explicite
- ✅ Rate limiting (1 req/sec)
- ✅ Lien vers la source originale
- ✅ Collecte de données publiques uniquement

## Performance

- SSR/SSG via Vite
- Images optimisées (lazy loading)
- Requêtes mises en cache (5 min)
- Bundle optimisé (~400KB gzippé)

## Design

- Design system cohérent
- Accent rouge pour les actions
- Responsive desktop-first
- Accessibilité AA
- Animations et transitions fluides

## TODO / Améliorations futures

- [ ] Scraping automatique via CRON
- [ ] Système de notification pour nouveaux événements
- [ ] Export iCal/Google Calendar
- [ ] Favoris utilisateur (avec auth)
- [ ] Recherche avancée (plein texte)
- [ ] Géolocalisation et carte
- [ ] Support multi-langues
- [ ] Analytics des événements populaires

## License

Cette plateforme est fournie à titre d'exemple. Assurez-vous de respecter les conditions d'utilisation des sites sources.
