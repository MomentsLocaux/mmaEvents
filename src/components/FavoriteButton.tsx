import { useState } from 'react';
import { Heart } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { addFavorite, removeFavorite, isFavorite } from '../lib/favorites';

interface FavoriteButtonProps {
  eventId: string;
  onAuthRequired?: () => void;
}

export default function FavoriteButton({ eventId, onAuthRequired }: FavoriteButtonProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isHovered, setIsHovered] = useState(false);

  const { data: favorite } = useQuery({
    queryKey: ['favorite', eventId],
    queryFn: () => isFavorite(eventId),
    enabled: !!user,
  });

  const addMutation = useMutation({
    mutationFn: () => addFavorite(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorite', eventId] });
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => removeFavorite(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorite', eventId] });
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      onAuthRequired?.();
      return;
    }

    if (favorite) {
      removeMutation.mutate();
    } else {
      addMutation.mutate();
    }
  };

  return (
    <button
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="p-2 rounded-full hover:bg-gray-100 transition-colors"
      title={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
    >
      <Heart
        className={`w-5 h-5 transition-colors ${
          favorite
            ? 'fill-red-600 text-red-600'
            : isHovered
            ? 'text-red-600'
            : 'text-gray-400'
        }`}
      />
    </button>
  );
}
