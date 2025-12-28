import { createClient } from 'npm:@supabase/supabase-js@2';
import axios from 'npm:axios@1.6.7';
import * as cheerio from 'npm:cheerio@1.0.0-rc.12';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const UFC_CRAWL_DELAY_MS = 15000;
const UFC_SITEMAP_URL = 'https://www.ufc.com/sitemap.xml';

interface UFCEvent {
  source_id: string;
  source_url: string;
  name: string;
  description?: string;
  category: string;
  event_type: string;
  city?: string;
  venue?: string;
  country?: string;
  date_start: string;
  date_end?: string;
  image_url?: string;
  published_at?: string;
  last_seen_at: string;
  organization_id?: string;
}

interface Fight {
  event_id: string;
  fighter_red: string;
  fighter_blue: string;
  weight_class?: string;
  bout_order: number;
  is_title_fight: boolean;
  is_main_event: boolean;
  rounds: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { source_id, max_events } = await req.json();

    if (!source_id) {
      return new Response(
        JSON.stringify({ error: 'source_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: source, error: sourceError } = await supabase
      .from('sources')
      .select('*')
      .eq('id', source_id)
      .single();

    if (sourceError || !source) {
      return new Response(
        JSON.stringify({ error: 'Source not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!source.enabled) {
      return new Response(
        JSON.stringify({ error: 'Source is disabled' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: ufcOrg } = await supabase
      .from('organizations')
      .select('id')
      .eq('slug', 'ufc')
      .maybeSingle();

    const organizationId = ufcOrg?.id;

    const logId = crypto.randomUUID();
    await supabase.from('scrape_logs').insert({
      id: logId,
      source_id: source.id,
      status: 'running',
    });

    let eventsFound = 0;
    let eventsNew = 0;
    let eventsUpdated = 0;
    let fightsCreated = 0;
    const errors: string[] = [];

    try {
      const eventUrls = await extractUFCEventUrls(UFC_SITEMAP_URL);
      eventsFound = eventUrls.length;

      const limit = max_events || 10;
      const urlsToProcess = eventUrls.slice(0, limit);

      for (const url of urlsToProcess) {
        try {
          const { data: existing } = await supabase
            .from('events')
            .select('id')
            .eq('source_url', url)
            .maybeSingle();

          const eventData = await scrapeUFCEventPage(url);

          if (eventData) {
            eventData.event.source_id = source.id;
            eventData.event.source_url = url;
            eventData.event.last_seen_at = new Date().toISOString();
            eventData.event.organization_id = organizationId;

            let eventId: string;

            if (existing) {
              await supabase
                .from('events')
                .update(eventData.event)
                .eq('id', existing.id);
              eventId = existing.id;
              eventsUpdated++;

              await supabase
                .from('fights')
                .delete()
                .eq('event_id', eventId);
            } else {
              const { data: newEvent } = await supabase
                .from('events')
                .insert(eventData.event)
                .select('id')
                .single();
              eventId = newEvent!.id;
              eventsNew++;
            }

            if (eventData.fights.length > 0) {
              const fightsToInsert = eventData.fights.map(f => ({
                ...f,
                event_id: eventId,
              }));

              await supabase.from('fights').insert(fightsToInsert);
              fightsCreated += fightsToInsert.length;
            }
          }

          await new Promise(resolve => setTimeout(resolve, UFC_CRAWL_DELAY_MS));
        } catch (error) {
          errors.push(`Error scraping ${url}: ${error.message}`);
        }
      }

      await supabase
        .from('sources')
        .update({ last_scraped_at: new Date().toISOString() })
        .eq('id', source.id);

      await supabase
        .from('scrape_logs')
        .update({
          completed_at: new Date().toISOString(),
          status: 'completed',
          events_found: eventsFound,
          events_new: eventsNew,
          events_updated: eventsUpdated,
          errors: errors,
        })
        .eq('id', logId);

      return new Response(
        JSON.stringify({
          success: true,
          events_found: eventsFound,
          events_new: eventsNew,
          events_updated: eventsUpdated,
          fights_created: fightsCreated,
          errors: errors.length > 0 ? errors : undefined,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } catch (error) {
      await supabase
        .from('scrape_logs')
        .update({
          completed_at: new Date().toISOString(),
          status: 'failed',
          events_found: eventsFound,
          events_new: eventsNew,
          events_updated: eventsUpdated,
          errors: [...errors, error.message],
        })
        .eq('id', logId);

      throw error;
    }
  } catch (error) {
    console.error('UFC scraping error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function extractUFCEventUrls(sitemapIndexUrl: string): Promise<string[]> {
  const urls: string[] = [];

  try {
    const response = await axios.get(sitemapIndexUrl, {
      headers: {
        'User-Agent': 'UFCEventsBot/1.0 (Compatible; MMA Events Aggregator)',
        'Accept': 'application/xml,text/xml,*/*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Connection': 'keep-alive',
      },
      timeout: 15000,
    });

    const $ = cheerio.load(response.data, { xmlMode: true });
    const sitemapUrls: string[] = [];

    $('sitemap > loc').each((_, elem) => {
      const url = $(elem).text();
      if (url.includes('event')) {
        sitemapUrls.push(url);
      }
    });

    if (sitemapUrls.length === 0) {
      $('url > loc').each((_, elem) => {
        const url = $(elem).text();
        if (url.includes('/event/')) {
          urls.push(url);
        }
      });
      return urls;
    }

    for (const sitemapUrl of sitemapUrls) {
      try {
        await new Promise(resolve => setTimeout(resolve, UFC_CRAWL_DELAY_MS));

        const sitemapResponse = await axios.get(sitemapUrl, {
          headers: {
            'User-Agent': 'UFCEventsBot/1.0 (Compatible; MMA Events Aggregator)',
            'Accept': 'application/xml,text/xml,*/*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Connection': 'keep-alive',
          },
          timeout: 15000,
        });

        const $sitemap = cheerio.load(sitemapResponse.data, { xmlMode: true });
        $sitemap('url > loc').each((_, elem) => {
          const url = $sitemap(elem).text();
          if (url.includes('/event/')) {
            urls.push(url);
          }
        });
      } catch (error) {
        console.error(`Error fetching sitemap ${sitemapUrl}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error extracting URLs from UFC sitemap:', error.message);
  }

  return urls;
}

async function scrapeUFCEventPage(url: string): Promise<{ event: UFCEvent; fights: Fight[] } | null> {
  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'max-age=0',
        'Referer': 'https://www.ufc.com',
      },
      timeout: 20000,
    });

    const $ = cheerio.load(response.data);

    const title = $('h1').first().text().trim() || 
                  $('meta[property="og:title"]').attr('content') || 
                  $('.event-title, .c-hero--title').first().text().trim();
    
    if (!title) {
      return null;
    }

    const description = $('meta[property="og:description"]').attr('content') || 
                        $('.event-description, .c-hero--description').first().text().trim() || 
                        '';

    const imageUrl = $('meta[property="og:image"]').attr('content') || 
                     $('.event-image img, .c-hero--image img').first().attr('src') || 
                     '';

    const dateTimeAttr = $('time[datetime]').first().attr('datetime');
    const publishedTime = $('meta[property="article:published_time"]').attr('content');
    const dateText = dateTimeAttr || publishedTime ||
                     $('.event-date, .c-hero__headline-suffix').first().text().trim() ||
                     '';

    let dateStart = new Date().toISOString();
    if (dateText) {
      try {
        const parsed = new Date(dateText);
        if (!isNaN(parsed.getTime())) {
          dateStart = parsed.toISOString();
        }
      } catch (e) {
        console.log(`Failed to parse date "${dateText}" for ${url}`);
      }
    }

    const locationText = $('.event-location, .c-hero__headline-suffix, .field--location').first().text().trim();
    const [city, venue] = parseLocation(locationText);

    const fights: Fight[] = [];
    let boutOrder = 0;

    $('.l-listing__item, .c-listing-fight, .fight-card-bout, [class*="bout"]').each((index, elem) => {
      const $fight = $(elem);
      
      const fighterRed = $fight.find('.c-listing-fight__corner--red .c-listing-fight__corner-name, .fighter-red, .corner-red .fighter-name').first().text().trim();
      const fighterBlue = $fight.find('.c-listing-fight__corner--blue .c-listing-fight__corner-name, .fighter-blue, .corner-blue .fighter-name').first().text().trim();
      
      if (fighterRed && fighterBlue) {
        const weightClass = $fight.find('.c-listing-fight__class-text, .weight-class, .division').first().text().trim();
        const isTitleFight = $fight.find('.c-listing-fight__title, .title-fight').length > 0 || 
                            weightClass.toLowerCase().includes('title');
        const isMainEvent = index === 0 || 
                           $fight.find('.main-event, .c-listing-fight--main').length > 0;
        
        fights.push({
          event_id: '',
          fighter_red: fighterRed,
          fighter_blue: fighterBlue,
          weight_class: weightClass || undefined,
          bout_order: boutOrder++,
          is_title_fight: isTitleFight,
          is_main_event: isMainEvent,
          rounds: isTitleFight ? 5 : 3,
        });
      }
    });

    const event: UFCEvent = {
      source_id: '',
      source_url: url,
      name: title,
      description: description || undefined,
      category: 'MMA',
      event_type: 'sport',
      city: city || undefined,
      venue: venue || undefined,
      date_start: dateStart,
      image_url: imageUrl || undefined,
      published_at: dateText || undefined,
      last_seen_at: new Date().toISOString(),
    };

    return { event, fights };
  } catch (error) {
    console.error(`Error scraping UFC event page ${url}:`, error.message);
    return null;
  }
}

function parseLocation(locationText: string): [string | null, string | null] {
  if (!locationText) return [null, null];
  
  const parts = locationText.split(',').map(p => p.trim());
  
  if (parts.length >= 2) {
    return [parts[parts.length - 1], parts.slice(0, -1).join(', ')];
  }
  
  return [parts[0], null];
}
