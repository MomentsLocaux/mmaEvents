import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const url = new URL(req.url);
    const pathname = url.pathname.replace('/events-api', '');

    if (pathname === '/events' || pathname === '/events/') {
      return await getEvents(supabase, url.searchParams);
    }

    if (pathname.match(/^\/events\/[a-f0-9-]+$/)) {
      const id = pathname.split('/').pop();
      return await getEventById(supabase, id!);
    }

    if (pathname === '/filters' || pathname === '/filters/') {
      return await getFilters(supabase, url.searchParams);
    }

    return new Response(
      JSON.stringify({ error: 'Not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('API Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function getEvents(supabase: any, params: URLSearchParams) {
  try {
    const sortOrder = params.get('sort_order') === 'desc' ? false : true;

    let query = supabase
      .from('events')
      .select('*, organizations(slug, name, country), sources(name)', { count: 'exact' })
      .order('date_start', { ascending: sortOrder });

    const sourceType = params.get('source_type');
    if (sourceType === 'boxemag') {
      const { data: boxemagSource } = await supabase
        .from('sources')
        .select('id')
        .ilike('name', '%Boxemag%')
        .single();

      if (boxemagSource) {
        query = query.eq('source_id', boxemagSource.id);
      }
    } else if (sourceType === 'organization') {
      query = query.not('organization_id', 'is', null);
    }

    const dateFrom = params.get('date_from');
    if (dateFrom) {
      query = query.gte('date_start', dateFrom);
    }

    const dateTo = params.get('date_to');
    if (dateTo) {
      query = query.lte('date_start', dateTo);
    }

    const city = params.get('city');
    if (city && city !== 'all') {
      query = query.eq('city', city);
    }

    const category = params.get('category');
    if (category && category !== 'all') {
      query = query.eq('category', category);
    }

    const eventType = params.get('event_type');
    if (eventType && eventType !== 'all') {
      query = query.eq('event_type', eventType);
    }

    const promoter = params.get('promoter');
    if (promoter && promoter !== 'all') {
      query = query.eq('promoter', promoter);
    }

    const country = params.get('country');
    if (country && country !== 'all') {
      const { data: orgsInCountry } = await supabase
        .from('organizations')
        .select('id')
        .eq('country', country);

      if (orgsInCountry && orgsInCountry.length > 0) {
        const orgIds = orgsInCountry.map(org => org.id);
        query = query.in('organization_id', orgIds);
      }
    }

    const search = params.get('search');
    if (search) {
      query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    const limit = Math.min(parseInt(params.get('limit') || '20'), 100);
    const offset = parseInt(params.get('offset') || '0');
    
    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) throw error;

    return new Response(
      JSON.stringify({
        data,
        pagination: {
          total: count,
          limit,
          offset,
          hasMore: count ? offset + limit < count : false,
        },
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching events:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

async function getEventById(supabase: any, id: string) {
  try {
    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('*, organizations(slug, name, website, country)')
      .eq('id', id)
      .maybeSingle();

    if (eventError) throw eventError;

    if (!event) {
      return new Response(
        JSON.stringify({ error: 'Event not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: fights, error: fightsError } = await supabase
      .from('fights')
      .select('*')
      .eq('event_id', id)
      .order('bout_order', { ascending: true });

    if (fightsError) throw fightsError;

    const data = {
      ...event,
      fights: fights || [],
    };

    return new Response(
      JSON.stringify({ data }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching event:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

async function getFilters(supabase: any, params: URLSearchParams) {
  try {
    const sourceType = params.get('source_type');

    let eventsQuery = supabase
      .from('events')
      .select('city, category, event_type');

    if (sourceType === 'boxemag') {
      const { data: boxemagSource } = await supabase
        .from('sources')
        .select('id')
        .ilike('name', '%Boxemag%')
        .single();

      if (boxemagSource) {
        eventsQuery = eventsQuery.eq('source_id', boxemagSource.id);
      }
    } else if (sourceType === 'organization') {
      eventsQuery = eventsQuery.not('organization_id', 'is', null).gte('date_start', new Date().toISOString());
    }

    const { data: events } = await eventsQuery;

    const cities = sourceType === 'boxemag' ? [...new Set(events?.map(e => e.city).filter(Boolean) || [])].sort() : [];
    const categories = [...new Set(events?.map(e => e.category).filter(Boolean) || [])].sort();
    const eventTypes = sourceType === 'boxemag' ? [...new Set(events?.map(e => e.event_type).filter(Boolean) || [])].sort() : [];

    const { data: promoters } = await supabase
      .from('promoters')
      .select('name')
      .order('name');

    return new Response(
      JSON.stringify({
        cities,
        categories,
        event_types: eventTypes,
        promoters: promoters?.map(p => p.name) || [],
        countries: [],
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching filters:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}
