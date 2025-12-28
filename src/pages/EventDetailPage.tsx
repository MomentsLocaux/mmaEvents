import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { Calendar, MapPin, Tag, ExternalLink, ArrowLeft, Clock, Swords, Trophy, Users, Building2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { getEventById } from '../lib/api';
import { FALLBACK_IMAGE_URL } from '../lib/constants';

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['event', id],
    queryFn: () => getEventById(id!),
    enabled: !!id,
  });

  const event = data?.data;

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), "EEEE d MMMM yyyy 'à' HH:mm", { locale: fr });
    } catch {
      return dateString;
    }
  };

  const getEventTypeColor = (type?: string) => {
    const colors: Record<string, string> = {
      concert: 'bg-purple-100 text-purple-800 border-purple-200',
      sport: 'bg-red-100 text-red-800 border-red-200',
      conference: 'bg-blue-100 text-blue-800 border-blue-200',
      exposition: 'bg-green-100 text-green-800 border-green-200',
      spectacle: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      atelier: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    };
    return colors[type || ''] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse">
          <div className="h-96 bg-gray-200 rounded-lg mb-6" />
          <div className="h-8 bg-gray-200 rounded w-3/4 mb-4" />
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-8" />
          <div className="space-y-3">
            <div className="h-4 bg-gray-200 rounded" />
            <div className="h-4 bg-gray-200 rounded" />
            <div className="h-4 bg-gray-200 rounded w-5/6" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <h2 className="text-xl font-semibold text-red-900 mb-2">Événement introuvable</h2>
          <p className="text-red-700 mb-4">Cet événement n'existe pas ou a été supprimé.</p>
          <Link
            to="/"
            className="inline-flex items-center space-x-2 text-red-600 hover:text-red-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour aux événements</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/"
        className="inline-flex items-center space-x-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Retour aux événements</span>
      </Link>

      <div className="aspect-video rounded-lg overflow-hidden mb-6 shadow-lg">
        <img
          src={event.image_url || FALLBACK_IMAGE_URL}
          alt={event.name || event.title || 'Event'}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 md:p-8">
        <div className="flex items-start justify-between gap-4 mb-4">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 flex-1">
            {event.name || event.title}
          </h1>
          {event.event_type && (
            <span className={`px-3 py-1.5 text-sm font-medium rounded-full border ${getEventTypeColor(event.event_type)}`}>
              {event.event_type}
            </span>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
          <div className="flex items-start space-x-3">
            <Calendar className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm text-gray-500 mb-0.5">Date de début</div>
              <div className="font-medium text-gray-900">{formatDate(event.date_start)}</div>
            </div>
          </div>

          {event.date_end && (
            <div className="flex items-start space-x-3">
              <Clock className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm text-gray-500 mb-0.5">Date de fin</div>
                <div className="font-medium text-gray-900">{formatDate(event.date_end)}</div>
              </div>
            </div>
          )}

          {event.city && (
            <div className="flex items-start space-x-3">
              <MapPin className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm text-gray-500 mb-0.5">Ville</div>
                <div className="font-medium text-gray-900">{event.city}</div>
              </div>
            </div>
          )}

          {event.venue && (
            <div className="flex items-start space-x-3">
              <MapPin className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm text-gray-500 mb-0.5">Lieu</div>
                <div className="font-medium text-gray-900">{event.venue}</div>
              </div>
            </div>
          )}

          {event.category && (
            <div className="flex items-start space-x-3">
              <Tag className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm text-gray-500 mb-0.5">Catégorie</div>
                <div className="font-medium text-gray-900">{event.category}</div>
              </div>
            </div>
          )}

          {event.promoter && (
            <div className="flex items-start space-x-3">
              <Building2 className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm text-gray-500 mb-0.5">Organisation</div>
                <div className="font-medium text-gray-900">{event.promoter}</div>
              </div>
            </div>
          )}
        </div>

        {event.description && (
          <div className="prose prose-gray max-w-none mb-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Description</h2>
            <p className="text-gray-700 leading-relaxed whitespace-pre-line">
              {event.description}
            </p>
          </div>
        )}

        {event.fights && event.fights.length > 0 && (
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center space-x-2">
              <Swords className="w-6 h-6 text-red-600" />
              <span>Carte des combats</span>
            </h2>
            <div className="space-y-3">
              {event.fights.map((fight: any, index: number) => (
                <div
                  key={fight.id || index}
                  className={`border rounded-lg p-4 transition-colors ${
                    fight.is_main_event
                      ? 'bg-gradient-to-r from-red-50 to-orange-50 border-red-300'
                      : 'bg-white border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-2">
                      {fight.is_main_event && (
                        <span className="px-2 py-1 bg-red-600 text-white text-xs font-bold rounded-full uppercase">
                          Main Event
                        </span>
                      )}
                      {fight.is_title_fight && (
                        <span className="flex items-center space-x-1 px-2 py-1 bg-yellow-500 text-white text-xs font-bold rounded-full">
                          <Trophy className="w-3 h-3" />
                          <span>Titre</span>
                        </span>
                      )}
                      {fight.weight_class && (
                        <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs font-medium rounded-full">
                          {fight.weight_class}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-gray-500 font-medium">
                      {fight.rounds} round{fight.rounds > 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex-1 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <Users className="w-4 h-4 text-red-600" />
                        <span className="font-semibold text-gray-900">{fight.fighter_red}</span>
                      </div>
                      <div className="text-xs text-red-600 mt-1">Rouge</div>
                    </div>

                    <div className="px-6 flex items-center">
                      <span className="text-2xl font-bold text-gray-400">VS</span>
                    </div>

                    <div className="flex-1 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <Users className="w-4 h-4 text-blue-600" />
                        <span className="font-semibold text-gray-900">{fight.fighter_blue}</span>
                      </div>
                      <div className="text-xs text-blue-600 mt-1">Bleu</div>
                    </div>
                  </div>

                  {fight.result && fight.winner && (
                    <div className="mt-3 pt-3 border-t border-gray-200 text-center">
                      <div className="text-sm">
                        <span className="text-gray-600">Résultat: </span>
                        <span className="font-semibold text-gray-900">{fight.winner}</span>
                        <span className="text-gray-600"> par </span>
                        <span className="font-medium text-red-600">{fight.result}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-gray-200 pt-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-2 flex items-center space-x-2">
              <ExternalLink className="w-4 h-4" />
              <span>Source originale</span>
            </h3>
            <p className="text-sm text-blue-800 mb-3">
              Cet événement provient de : <strong>{event.sources?.name || 'Source externe'}</strong>
            </p>
            <a
              href={event.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <span>Voir sur le site source</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
