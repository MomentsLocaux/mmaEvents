import { createClient } from 'npm:@supabase/supabase-js@2';
import axios from 'npm:axios@1.6.7';
import * as cheerio from 'npm:cheerio@1.0.0-rc.12';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface ScrapeConfig {
  selectors?: {
    title?: string;
    description?: string;
    image?: string;
    date?: string;
    dateEnd?: string;
    location?: string;
    city?: string;
    category?: string;
  };
  rate_limit_ms?: number;
}

interface EventData {
  source_id: string;
  source_url: string;
  title: string;
  description?: string;
  category?: string;
  event_type?: string;
  city?: string;
  venue?: string;
  date_start: string;
  date_end?: string;
  image_url?: string;
  published_at?: string;
  last_seen_at: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { source_id } = await req.json();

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

    const logId = crypto.randomUUID();
    await supabase.from('scrape_logs').insert({
      id: logId,
      source_id: source.id,
      status: 'running',
    });

    let eventsFound = 0;
    let eventsNew = 0;
    let eventsUpdated = 0;
    const errors: string[] = [];

    try {
      const eventUrls = await extractEventUrlsFromSitemap(source.sitemap_url);
      eventsFound = eventUrls.length;

      const rateLimit = source.scrape_config?.rate_limit_ms || 1000;

      for (const url of eventUrls) {
        try {
          const { data: existing } = await supabase
            .from('events')
            .select('id')
            .eq('source_url', url)
            .maybeSingle();

          const eventData = await scrapeEventPage(url, source.scrape_config || {});
          
          if (eventData) {
            eventData.source_id = source.id;
            eventData.source_url = url;
            eventData.last_seen_at = new Date().toISOString();

            if (existing) {
              await supabase
                .from('events')
                .update(eventData)
                .eq('id', existing.id);
              eventsUpdated++;
            } else {
              await supabase.from('events').insert(eventData);
              eventsNew++;
            }
          }

          await new Promise(resolve => setTimeout(resolve, rateLimit));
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
    console.error('Scraping error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function extractEventUrlsFromSitemap(sitemapIndexUrl: string): Promise<string[]> {
  const urls: string[] = [];

  try {
    const response = await axios.get(sitemapIndexUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'max-age=0',
      },
      timeout: 15000,
    });

    const $ = cheerio.load(response.data, { xmlMode: true });
    const sitemapUrls: string[] = [];

    $('sitemap > loc').each((_, elem) => {
      const url = $(elem).text();
      if (url.includes('event') || url.includes('post')) {
        sitemapUrls.push(url);
      }
    });

    if (sitemapUrls.length === 0) {
      $('url > loc').each((_, elem) => {
        urls.push($(elem).text());
      });
      return urls;
    }

    for (const sitemapUrl of sitemapUrls) {
      try {
        const sitemapResponse = await axios.get(sitemapUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
            'Cache-Control': 'max-age=0',
          },
          timeout: 15000,
        });

        const $sitemap = cheerio.load(sitemapResponse.data, { xmlMode: true });
        $sitemap('url > loc').each((_, elem) => {
          urls.push($sitemap(elem).text());
        });

        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`Error fetching sitemap ${sitemapUrl}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error extracting URLs from sitemap:', error.message);
  }

  return urls;
}

async function scrapeEventPage(url: string, config: ScrapeConfig): Promise<EventData | null> {
  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'max-age=0',
        'Referer': new URL(url).origin,
      },
      timeout: 20000,
    });

    const $ = cheerio.load(response.data);

    const title = $(config.selectors?.title || 'h1, .entry-title, [class*="title"]').first().text().trim();
    
    if (!title) {
      return null;
    }

    let description = '';
    const descSelector = config.selectors?.description || '.entry-content, [class*="description"], [class*="content"]';
    $(descSelector).first().find('script, style').remove();
    description = $(descSelector).first().text().trim().substring(0, 2000);

    const imageUrl = 
      $('meta[property="og:image"]').attr('content') ||
      $(config.selectors?.image || '.wp-post-image, [class*="featured"]').first().attr('src') ||
      $('img').first().attr('src') ||
      '';

    const dateText = $(config.selectors?.date || '.event-date, [class*="date"], time').first().text().trim() ||
                     $('meta[property="article:published_time"]').attr('content') ||
                     '';

    let dateStart = new Date().toISOString();
    if (dateText) {
      try {
        const parsed = new Date(dateText);
        if (!isNaN(parsed.getTime())) {
          dateStart = parsed.toISOString();
        }
      } catch {}
    }

    const city = $(config.selectors?.city || '[class*="city"], [class*="location"]').first().text().trim();
    const venue = $(config.selectors?.location || '[class*="venue"], [class*="location"]').first().text().trim();
    const category = $(config.selectors?.category || '.category, [rel="category"]').first().text().trim();

    return {
      source_id: '',
      source_url: url,
      title,
      description,
      category: category || undefined,
      event_type: inferEventType(title, description, category),
      city: city || undefined,
      venue: venue || undefined,
      date_start: dateStart,
      image_url: imageUrl || undefined,
      published_at: dateText || undefined,
      last_seen_at: new Date().toISOString(),
    };
  } catch (error) {
    console.error(`Error scraping event page ${url}:`, error.message);
    return null;
  }
}

function inferEventType(title: string, description: string, category: string): string {
  const text = `${title} ${description} ${category}`.toLowerCase();
  
  if (text.match(/concert|musique|music|festival/)) return 'concert';
  if (text.match(/sport|match|compétition|tournoi/)) return 'sport';
  if (text.match(/conférence|conference|séminaire|webinar/)) return 'conference';
  if (text.match(/exposition|expo|galerie|musée/)) return 'exposition';
  if (text.match(/théâtre|theater|spectacle|show/)) return 'spectacle';
  if (text.match(/atelier|workshop|formation|cours/)) return 'atelier';
  
  return 'autre';
}