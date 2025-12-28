import { Event, EventsResponse, FiltersResponse, EventFilters } from '../types/event';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const API_BASE = `${SUPABASE_URL}/functions/v1`;

async function fetchAPI(endpoint: string) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`API Error: ${response.statusText}`);
  }

  return response.json();
}

export async function getEvents(filters: EventFilters = {}): Promise<EventsResponse> {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, String(value));
    }
  });

  return fetchAPI(`/events-api/events?${params.toString()}`);
}

export async function getEventById(id: string): Promise<{ data: Event }> {
  return fetchAPI(`/events-api/events/${id}`);
}

export async function getFilters(sourceType?: 'boxemag' | 'organization'): Promise<FiltersResponse> {
  const params = sourceType ? `?source_type=${sourceType}` : '';
  return fetchAPI(`/events-api/filters${params}`);
}
