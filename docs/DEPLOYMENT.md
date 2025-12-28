# Guide de Déploiement

## Prérequis

- Compte Supabase (gratuit ou payant)
- Node.js 20+ installé
- Git installé
- Compte Vercel/Netlify (pour frontend) - optionnel

## Étape 1 : Configuration Supabase

### 1.1 Créer un projet Supabase

1. Aller sur [supabase.com](https://supabase.com)
2. Créer un nouveau projet
3. Noter les credentials :
   - Project URL
   - Anon (public) key
   - Service role key (secret)

### 1.2 Configurer la base de données

Les tables sont déjà créées si vous avez suivi le setup initial. Sinon :

1. Aller dans SQL Editor
2. Exécuter le contenu du fichier `migrations/` (si disponible)
3. Vérifier que les tables `sources`, `events`, `scrape_logs` existent

### 1.3 Déployer les Edge Functions

Les Edge Functions sont déjà déployées dans Supabase :
- `scrape-events` : Service de scraping
- `events-api` : API REST

Vous pouvez vérifier leur statut dans le dashboard Supabase → Edge Functions.

## Étape 2 : Configuration Frontend

### 2.1 Cloner et configurer

```bash
# Cloner le projet (si depuis git)
git clone <votre-repo>
cd <projet>

# Installer les dépendances
npm install
```

### 2.2 Variables d'environnement

Créer un fichier `.env` à la racine :

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### 2.3 Tester en local

```bash
npm run dev
```

Ouvrir http://localhost:5173

### 2.4 Build

```bash
npm run build
```

Le dossier `dist/` contient les fichiers statiques.

## Étape 3 : Déploiement Frontend

### Option A : Vercel (Recommandé)

1. Installer Vercel CLI :
```bash
npm i -g vercel
```

2. Déployer :
```bash
vercel
```

3. Configurer les variables d'environnement dans le dashboard Vercel

4. Variables à ajouter :
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

### Option B : Netlify

1. Installer Netlify CLI :
```bash
npm i -g netlify-cli
```

2. Déployer :
```bash
netlify deploy --prod
```

3. Ajouter les variables d'environnement dans Netlify dashboard

### Option C : Hébergement statique manuel

Uploader le contenu du dossier `dist/` sur :
- GitHub Pages
- AWS S3 + CloudFront
- DigitalOcean Spaces
- Cloudflare Pages

## Étape 4 : Ajouter des Sources

### 4.1 Insérer une source

Dans Supabase SQL Editor :

```sql
INSERT INTO sources (name, sitemap_url, enabled)
VALUES (
  'Nom de la source',
  'https://example.com/sitemap_index.xml',
  true
);
```

### 4.2 Récupérer l'ID de la source

```sql
SELECT id, name FROM sources;
```

### 4.3 Tester le scraping

```bash
curl -X POST https://your-project.supabase.co/functions/v1/scrape-events \
  -H "Content-Type: application/json" \
  -d '{"source_id": "uuid-de-la-source"}'
```

## Étape 5 : Automatisation du Scraping

### Option A : Webhook externe (cron-job.org)

1. Créer un compte sur [cron-job.org](https://cron-job.org)
2. Créer un nouveau cron job
3. URL : `https://your-project.supabase.co/functions/v1/scrape-events`
4. Méthode : POST
5. Body :
```json
{
  "source_id": "uuid-de-la-source"
}
```
6. Fréquence : quotidienne (ex: 3h du matin)

### Option B : GitHub Actions

Créer `.github/workflows/scrape.yml` :

```yaml
name: Daily Scraping

on:
  schedule:
    - cron: '0 3 * * *'  # Tous les jours à 3h
  workflow_dispatch:      # Permet déclenchement manuel

jobs:
  scrape:
    runs-on: ubuntu-latest
    steps:
      - name: Scrape events
        run: |
          curl -X POST ${{ secrets.SUPABASE_URL }}/functions/v1/scrape-events \
            -H "Content-Type: application/json" \
            -d '{"source_id": "${{ secrets.SOURCE_ID }}"}'
```

Ajouter dans GitHub Secrets :
- `SUPABASE_URL`
- `SOURCE_ID`

### Option C : Supabase Edge Function avec pg_cron (Payant)

Requiert plan Supabase Pro avec accès à pg_cron.

## Étape 6 : Données de test

Pour ajouter des événements de test :

```bash
# Exécuter le fichier sample-data.sql
cat docs/sample-data.sql
```

Remplacer `YOUR-SOURCE-ID` par l'UUID d'une source, puis exécuter dans SQL Editor.

## Étape 7 : Configuration DNS (Optionnel)

Si vous utilisez un domaine personnalisé :

1. Acheter un domaine (Namecheap, Cloudflare, etc.)
2. Configurer les DNS :
   - Vercel : Ajouter CNAME vers `cname.vercel-dns.com`
   - Netlify : Ajouter CNAME vers `<site-name>.netlify.app`
3. Configurer SSL (automatique avec Vercel/Netlify)

## Étape 8 : Monitoring

### Supabase Dashboard

- Logs des Edge Functions : Functions → Logs
- Performances DB : Database → Query Performance
- Erreurs : Logs & Events

### Vérifications régulières

```sql
-- Nombre d'événements par source
SELECT s.name, COUNT(e.id) as event_count
FROM sources s
LEFT JOIN events e ON e.source_id = s.id
GROUP BY s.id, s.name;

-- Derniers scrapes
SELECT
  s.name,
  sl.started_at,
  sl.completed_at,
  sl.status,
  sl.events_found,
  sl.events_new
FROM scrape_logs sl
JOIN sources s ON s.id = sl.source_id
ORDER BY sl.started_at DESC
LIMIT 10;

-- Événements à venir
SELECT COUNT(*) FROM events WHERE date_start > NOW();
```

## Étape 9 : Sécurité

### Checklist de sécurité

- [ ] Variables d'environnement sécurisées (pas dans le code)
- [ ] Service Role Key jamais exposée côté client
- [ ] RLS activé et testé sur toutes les tables
- [ ] Rate limiting configuré sur Edge Functions
- [ ] CORS correctement configuré
- [ ] HTTPS obligatoire (automatique avec Vercel/Netlify)

### Tester RLS

```sql
-- Se connecter avec anon key et tester
SELECT * FROM events;  -- Doit fonctionner
INSERT INTO events (...);  -- Doit échouer
```

## Étape 10 : Maintenance

### Nettoyage des événements passés (mensuel)

```sql
DELETE FROM events
WHERE date_start < NOW() - INTERVAL '3 months';
```

### Nettoyage des logs (trimestriel)

```sql
DELETE FROM scrape_logs
WHERE created_at < NOW() - INTERVAL '6 months';
```

### Sauvegarde

Supabase fait des backups automatiques (Pro plan). Pour backup manuel :

```bash
# Exporter la structure
pg_dump --schema-only <connection-string> > schema.sql

# Exporter les données
pg_dump --data-only <connection-string> > data.sql
```

## Troubleshooting

### Problème : Les événements ne s'affichent pas

**Solutions :**
1. Vérifier que des événements existent : `SELECT COUNT(*) FROM events`
2. Vérifier la date : `SELECT * FROM events WHERE date_start > NOW()`
3. Vérifier RLS : tester avec SQL editor
4. Vérifier les logs API dans Supabase

### Problème : Scraping échoue

**Solutions :**
1. Vérifier les logs : Functions → scrape-events → Logs
2. Tester le sitemap manuellement : ouvrir l'URL dans le navigateur
3. Vérifier que la source est `enabled=true`
4. Vérifier le format de l'URL source

### Problème : Images ne s'affichent pas

**Solutions :**
1. Vérifier que les URLs sont complètes (pas relatives)
2. Vérifier CORS du site source
3. Utiliser un proxy d'images si nécessaire

### Problème : Build échoue

**Solutions :**
1. Supprimer node_modules : `rm -rf node_modules && npm install`
2. Vérifier la version Node : `node -v` (doit être 20+)
3. Nettoyer le cache : `npm cache clean --force`

## Support

Pour toute question :
1. Consulter la documentation : [README.md](../README.md)
2. Consulter l'architecture : [ARCHITECTURE.md](./ARCHITECTURE.md)
3. Vérifier les logs Supabase
