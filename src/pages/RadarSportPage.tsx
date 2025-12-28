import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import EventCard from '../components/EventCard';
import EventCardSkeleton from '../components/EventCardSkeleton';
import Filters from '../components/Filters';
import { getEvents, getFilters } from '../lib/api';
import { EventFilters } from '../types/event';

export default function RadarSportPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const filters: EventFilters = {
    source_type: 'boxemag',
    search: searchParams.get('search') || undefined,
    city: searchParams.get('city') || undefined,
    category: searchParams.get('category') || undefined,
    event_type: searchParams.get('event_type') || undefined,
    date_from: searchParams.get('date_from') || undefined,
    date_to: searchParams.get('date_to') || undefined,
    sort_order: (searchParams.get('sort_order') as 'asc' | 'desc') || 'desc',
    offset: parseInt(searchParams.get('offset') || '0'),
    limit: 20,
  };

  const { data: eventsData, isLoading: eventsLoading, error: eventsError } = useQuery({
    queryKey: ['radarsport-events', filters],
    queryFn: () => getEvents(filters),
  });

  const { data: filtersData } = useQuery({
    queryKey: ['radarsport-filters'],
    queryFn: () => getFilters('boxemag'),
  });

  const handleFilterChange = (newFilters: EventFilters) => {
    const params = new URLSearchParams();
    Object.entries(newFilters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '' && key !== 'source_type') {
        params.set(key, String(value));
      }
    });
    setSearchParams(params);
  };

  const handlePrevPage = () => {
    const newOffset = Math.max(0, (filters.offset || 0) - (filters.limit || 20));
    handleFilterChange({ ...filters, offset: newOffset });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextPage = () => {
    const newOffset = (filters.offset || 0) + (filters.limit || 20);
    handleFilterChange({ ...filters, offset: newOffset });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      if (filters.search !== undefined) {
        handleFilterChange({ ...filters, offset: 0 });
      }
    }, 500);

    return () => clearTimeout(debounceTimer);
  }, [filters.search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Radar Sport</h1>
        <p className="text-gray-600">
          Découvrez les événements de MMA, boxe, catch et autres sports de combat
        </p>
        <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3">
          <p className="text-sm text-amber-800">
            Les événements affichés sont issus d'archives BoxeMag (2021-2022). Le scraping de sources actives est en cours de développement.
          </p>
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-4 lg:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-4">
            {filtersData && (
              <Filters
                filters={filters}
                onFilterChange={handleFilterChange}
                cities={filtersData.cities}
                categories={filtersData.categories}
                eventTypes={filtersData.event_types}
                promoters={[]}
                countries={[]}
                hidePromoters={true}
                hideCountries={true}
              />
            )}
          </div>
        </aside>

        <div className="lg:col-span-3">
          <div className="lg:hidden mb-4">
            <button
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              className="w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              Filtres {mobileFiltersOpen ? '▲' : '▼'}
            </button>
            {mobileFiltersOpen && filtersData && (
              <div className="mt-4">
                <Filters
                  filters={filters}
                  onFilterChange={handleFilterChange}
                  cities={filtersData.cities}
                  categories={filtersData.categories}
                  eventTypes={filtersData.event_types}
                  promoters={[]}
                  countries={[]}
                  hidePromoters={true}
                  hideCountries={true}
                />
              </div>
            )}
          </div>

          {eventsError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-medium text-red-900">Erreur de chargement</h3>
                <p className="text-sm text-red-700 mt-1">
                  Impossible de charger les événements. Veuillez réessayer.
                </p>
              </div>
            </div>
          )}

          {eventsLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <EventCardSkeleton key={i} />
              ))}
            </div>
          )}

          {eventsData && eventsData.data.length === 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
              <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Aucun événement trouvé
              </h3>
              <p className="text-gray-600">
                Essayez de modifier vos filtres pour voir plus de résultats
              </p>
            </div>
          )}

          {eventsData && eventsData.data.length > 0 && (
            <>
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm text-gray-600">
                  {eventsData.pagination.total} événement(s) trouvé(s)
                </div>
                <div className="flex items-center space-x-2">
                  <label htmlFor="sort-order" className="text-sm text-gray-700">
                    Trier par date:
                  </label>
                  <select
                    id="sort-order"
                    value={filters.sort_order || 'asc'}
                    onChange={(e) => handleFilterChange({ ...filters, sort_order: e.target.value as 'asc' | 'desc', offset: 0 })}
                    className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="asc">Plus ancien au plus récent</option>
                    <option value="desc">Plus récent au plus ancien</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mb-8">
                {eventsData.data.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>

              {(eventsData.pagination.offset > 0 || eventsData.pagination.hasMore) && (
                <div className="flex items-center justify-center space-x-4">
                  <button
                    onClick={handlePrevPage}
                    disabled={eventsData.pagination.offset === 0}
                    className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Précédent</span>
                  </button>

                  <span className="text-sm text-gray-600">
                    Page {Math.floor(eventsData.pagination.offset / eventsData.pagination.limit) + 1}
                  </span>

                  <button
                    onClick={handleNextPage}
                    disabled={!eventsData.pagination.hasMore}
                    className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                  >
                    <span>Suivant</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
