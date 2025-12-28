import { useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getFavorites } from '../lib/favorites';
import EventCard from '../components/EventCard';
import EventCardSkeleton from '../components/EventCardSkeleton';

export default function FavoritesPage() {
  const { user } = useAuth();

  const { data: favorites, isLoading } = useQuery({
    queryKey: ['favorites', user?.id],
    queryFn: () => getFavorites(user!.id),
    enabled: !!user,
  });

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center">
          <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Connectez-vous pour voir vos favoris</h2>
          <p className="text-gray-600">
            Vous devez être connecté pour accéder à vos événements favoris.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center space-x-3">
          <Heart className="w-8 h-8 text-red-600" />
          <span>Mes favoris</span>
        </h1>
        <p className="text-gray-600">
          Retrouvez tous vos événements favoris en un seul endroit.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      ) : favorites && favorites.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {favorites.map((favorite: any) => (
            <EventCard key={favorite.id} event={favorite.events} />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Aucun favori pour le moment</h2>
          <p className="text-gray-600">
            Ajoutez des événements à vos favoris en cliquant sur le coeur.
          </p>
        </div>
      )}
    </div>
  );
}
