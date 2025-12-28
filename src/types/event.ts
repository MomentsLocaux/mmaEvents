export interface Organization {
  id: string;
  slug: string;
  name: string;
  website?: string;
  country?: string;
  rate_limit_ms: number;
  sitemap_url?: string;
  enabled: boolean;
  last_scraped_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Fight {
  id: string;
  event_id: string;
  fighter_red: string;
  fighter_blue: string;
  weight_class?: string;
  bout_order: number;
  card_section?: string;
  is_title_fight: boolean;
  is_main_event: boolean;
  rounds: number;
  result?: string;
  winner?: string;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: string;
  source_id?: string;
  organization_id?: string;
  source_url: string;
  name: string;
  title?: string;
  description?: string;
  category?: string;
  event_type?: string;
  city?: string;
  venue?: string;
  country?: string;
  date_start: string;
  date_end?: string;
  image_url?: string;
  published_at?: string;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
  promoter?: string;
  sources?: {
    name: string;
    sitemap_url?: string;
  };
  organizations?: Organization;
  fights?: Fight[];
}

export interface EventsResponse {
  data: Event[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface FiltersResponse {
  cities: string[];
  categories: string[];
  event_types: string[];
  promoters: string[];
  countries: string[];
}

export interface EventFilters {
  source_type?: 'boxemag' | 'organization';
  date_from?: string;
  date_to?: string;
  city?: string;
  category?: string;
  event_type?: string;
  promoter?: string;
  country?: string;
  search?: string;
  sort_order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}
