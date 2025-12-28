import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Database, Shield, Code } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export default function AboutPage() {
  const { data: sources } = useQuery({
    queryKey: ['sources'],
    queryFn: async () => {
      const { data } = await supabase
        .from('sources')
        .select('*')
        .eq('enabled', true);
      return data || [];
    },
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          À propos de cette plateforme
        </h1>
        <p className="text-lg text-gray-700 leading-relaxed mb-6">
          Cette plateforme est un agrégateur d'événements publics qui collecte automatiquement
          des informations sur les événements à venir depuis différentes sources web.
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 mb-8">
        <h2 className="text-2xl font-semibold text-gray-900 mb-4 flex items-center space-x-2">
          <Code className="w-6 h-6 text-red-600" />
          <span>Comment ça marche ?</span>
        </h2>
        <div className="space-y-4 text-gray-700">
          <div className="flex items-start space-x-3">
            <div className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center flex-shrink-0 font-semibold">
              1
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-1">Collecte automatique</h3>
              <p>
                Notre système analyse les sitemaps XML des sites sources pour découvrir
                automatiquement les nouveaux événements publiés.
              </p>
            </div>
          </div>

          <div className="flex items-start space-x-3">
            <div className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center flex-shrink-0 font-semibold">
              2
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-1">Normalisation des données</h3>
              <p>
                Les informations sont extraites et normalisées pour une présentation cohérente
                (titre, date, lieu, description, image).
              </p>
            </div>
          </div>

          <div className="flex items-start space-x-3">
            <div className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center flex-shrink-0 font-semibold">
              3
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-1">Mise à jour quotidienne</h3>
              <p>
                La base de données est mise à jour quotidiennement pour vous présenter
                les événements les plus récents.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 mb-8">
        <h2 className="text-2xl font-semibold text-gray-900 mb-4 flex items-center space-x-2">
          <Database className="w-6 h-6 text-red-600" />
          <span>Sources de données</span>
        </h2>
        <p className="text-gray-700 mb-4">
          Les événements affichés proviennent des sources suivantes :
        </p>
        <div className="space-y-3">
          {sources && sources.length > 0 ? (
            sources.map((source) => (
              <div
                key={source.id}
                className="p-4 bg-gray-50 rounded-lg border border-gray-200"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">{source.name}</h3>
                    <p className="text-sm text-gray-500 mt-1">
                      Dernière mise à jour :{' '}
                      {source.last_scraped_at
                        ? new Date(source.last_scraped_at).toLocaleDateString('fr-FR')
                        : 'Jamais'}
                    </p>
                  </div>
                  {source.sitemap_url && (
                    <a
                      href={new URL(source.sitemap_url).origin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-red-600 hover:text-red-700"
                    >
                      <ExternalLink className="w-5 h-5" />
                    </a>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="text-gray-500 italic">Aucune source active pour le moment.</p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
        <h2 className="text-2xl font-semibold text-gray-900 mb-4 flex items-center space-x-2">
          <Shield className="w-6 h-6 text-red-600" />
          <span>Conformité et respect des sources</span>
        </h2>
        <div className="space-y-3 text-gray-700">
          <p>
            Nous respectons scrupuleusement les règles de collecte de données publiques :
          </p>
          <ul className="list-disc list-inside space-y-2 ml-4">
            <li>Respect du fichier robots.txt des sites sources</li>
            <li>Attribution claire de la source originale pour chaque événement</li>
            <li>Limitation du taux de requêtes (1 requête par seconde maximum)</li>
            <li>User-Agent explicite identifiant notre service</li>
            <li>Lien direct vers la page source originale</li>
            <li>Pas de duplication du contenu HTML complet</li>
            <li>Collecte uniquement de données publiques</li>
          </ul>
          <p className="mt-4 text-sm text-gray-600 bg-gray-50 p-4 rounded-lg border border-gray-200">
            Si vous êtes propriétaire d'un site source et souhaitez discuter de notre
            collecte de données ou demander des modifications, n'hésitez pas à nous contacter.
          </p>
        </div>
      </div>
    </div>
  );
}
