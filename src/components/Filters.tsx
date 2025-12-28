import { Search, X } from 'lucide-react';
import { EventFilters } from '../types/event';

interface FiltersProps {
  filters: EventFilters;
  onFilterChange: (filters: EventFilters) => void;
  cities: string[];
  categories: string[];
  eventTypes: string[];
  promoters: string[];
  countries: string[];
  hidePromoters?: boolean;
  hideCities?: boolean;
  hideEventTypes?: boolean;
  hideCountries?: boolean;
}

export default function Filters({
  filters,
  onFilterChange,
  cities,
  categories,
  eventTypes,
  promoters,
  countries,
  hidePromoters = false,
  hideCities = false,
  hideEventTypes = false,
  hideCountries = false,
}: FiltersProps) {
  const updateFilter = (key: keyof EventFilters, value: string) => {
    onFilterChange({
      ...filters,
      [key]: value === 'all' ? undefined : value,
      offset: 0,
    });
  };

  const hasActiveFilters = filters.city || filters.event_type || filters.promoter || filters.search;

  const clearFilters = () => {
    onFilterChange({
      offset: 0,
      limit: filters.limit,
    });
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-gray-900">Filtres</h2>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-sm text-red-600 hover:text-red-700 flex items-center space-x-1"
          >
            <X className="w-4 h-4" />
            <span>Effacer</span>
          </button>
        )}
      </div>

      <div>
        <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-1.5">
          Recherche
        </label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            id="search"
            type="text"
            value={filters.search || ''}
            onChange={(e) => updateFilter('search', e.target.value)}
            placeholder="Chercher un événement..."
            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
          />
        </div>
      </div>

      {!hidePromoters && (
        <div>
          <label htmlFor="promoter" className="block text-sm font-medium text-gray-700 mb-1.5">
            Organisation
          </label>
          <select
            id="promoter"
            value={filters.promoter || 'all'}
            onChange={(e) => updateFilter('promoter', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
          >
            <option value="all">Toutes les organisations</option>
            {promoters.map((promoter) => (
              <option key={promoter} value={promoter}>
                {promoter}
              </option>
            ))}
          </select>
        </div>
      )}

      {!hideCities && (
        <div>
          <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-1.5">
            Ville
          </label>
          <select
            id="city"
            value={filters.city || 'all'}
            onChange={(e) => updateFilter('city', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
          >
            <option value="all">Toutes les villes</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>
      )}

      {!hideEventTypes && (
        <div>
          <label htmlFor="event_type" className="block text-sm font-medium text-gray-700 mb-1.5">
            Type d'événement
          </label>
          <select
            id="event_type"
            value={filters.event_type || 'all'}
            onChange={(e) => updateFilter('event_type', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
          >
            <option value="all">Tous les types</option>
            {eventTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
