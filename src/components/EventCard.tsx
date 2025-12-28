import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Tag, Building2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Event } from '../types/event';
import { FALLBACK_IMAGE_URL } from '../lib/constants';
import FavoriteButton from './FavoriteButton';
import AuthModal from './AuthModal';

interface EventCardProps {
  event: Event;
}

export default function EventCard({ event }: EventCardProps) {
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'EEE d MMM yyyy', { locale: fr });
    } catch {
      return dateString;
    }
  };

  const getEventTypeColor = (type?: string) => {
    const colors: Record<string, string> = {
      concert: 'bg-purple-100 text-purple-800',
      sport: 'bg-red-100 text-red-800',
      conference: 'bg-blue-100 text-blue-800',
      exposition: 'bg-green-100 text-green-800',
      spectacle: 'bg-yellow-100 text-yellow-800',
      atelier: 'bg-indigo-100 text-indigo-800',
    };
    return colors[type || ''] || 'bg-gray-100 text-gray-800';
  };

  return (
    <>
      <Link
        to={`/events/${event.id}`}
        className="group bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow overflow-hidden border border-gray-200"
      >
        <div className="aspect-video bg-gray-200 overflow-hidden relative">
          <img
            src={event.image_url || FALLBACK_IMAGE_URL}
            alt={event.name || event.title || 'Event'}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
          <div className="absolute top-2 right-2 bg-white rounded-full shadow-md">
            <FavoriteButton eventId={event.id} onAuthRequired={() => setAuthModalOpen(true)} />
          </div>
        </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-semibold text-gray-900 group-hover:text-red-600 transition-colors line-clamp-2 flex-1">
            {event.name || event.title}
          </h3>
          {event.event_type && (
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getEventTypeColor(event.event_type)} whitespace-nowrap`}>
              {event.event_type}
            </span>
          )}
        </div>

        {event.description && (
          <p className="text-sm text-gray-600 line-clamp-2 mb-3">
            {event.description}
          </p>
        )}

        <div className="space-y-1.5 text-sm text-gray-500">
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-red-600" />
            <span>{formatDate(event.date_start)}</span>
          </div>

          {event.city && (
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-red-600" />
              <span>{event.city}</span>
            </div>
          )}

          {event.category && (
            <div className="flex items-center space-x-2">
              <Tag className="w-4 h-4 text-red-600" />
              <span>{event.category}</span>
            </div>
          )}

          {event.promoter && (
            <div className="flex items-center space-x-2">
              <Building2 className="w-4 h-4 text-red-600" />
              <span className="font-medium">{event.promoter}</span>
            </div>
          )}
        </div>
      </div>
      </Link>
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
}
