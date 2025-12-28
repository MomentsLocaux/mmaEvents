import { createClient } from 'npm:@supabase/supabase-js@2';
import axios from 'npm:axios@1.6.7';
import * as cheerio from 'npm:cheerio@1.0.0-rc.12';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const DEFAULT_CRAWL_DELAY_MS = 8000;
const BOXEMAG_LISTING_URL = 'https://boxemag.ouest-france.fr/evenement/';
const BOXEMAG_SITEMAP_URL = 'https://boxemag.ouest-france.fr/sitemap_index.xml';
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 5000;

interface BoxemagEvent {
  source_url: string;
  name: string;
  description?: string;
  category?: string;
  event_type?: string;
  city?: string;
  venue?: string;
  country?: string;
  date_start: string;
  date_end?: string;
  image_url?: string;
  last_seen_at: string;
  organization_id?: string;
  promoter?: string;
}

async function ensurePromoterExists(supabase: any, promoterName: string): Promise<void> {
  try {
    const { data: existing } = await supabase
      .from('promoters')
      .select('id')
      .eq('name', promoterName)
      .maybeSingle();

    if (!existing) {
      const { error: insertError } = await supabase
        .from('promoters')
        .insert({ name: promoterName });

      if (insertError) {
        console.error(`Failed to insert promoter ${promoterName}:`, insertError);
      } else {
        console.log(`New promoter added: ${promoterName}`);
      }
    }
  } catch (error) {
    console.error(`Error ensuring promoter exists for ${promoterName}:`, error.message);
  }
}

async function fetchWithRetry(url: string, options: any, retries = MAX_RETRIES): Promise<any> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await axios.get(url, options);
    } catch (error) {
      const isLastAttempt = attempt === retries;
      const isRetryableError = error.code === 'ECONNRESET' ||
                               error.code === 'ETIMEDOUT' ||
                               error.response?.status === 502 ||
                               error.response?.status === 503 ||
                               error.response?.status === 504;

      if (isRetryableError && !isLastAttempt) {
        console.log(`Retry attempt ${attempt + 1}/${retries} for ${url}`);
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
        continue;
      }

      throw error;
    }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { organization_id, max_events } = await req.json();

    if (!organization_id) {
      return new Response(
        JSON.stringify({ error: 'organization_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', organization_id)
      .single();

    if (orgError || !org) {
      return new Response(
        JSON.stringify({ error: 'Organization not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!org.enabled) {
      return new Response(
        JSON.stringify({ error: 'Organization is disabled' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const scrapeConfig = org.scrape_config || {};
    const crawlDelay = scrapeConfig.rate_limit_ms || DEFAULT_CRAWL_DELAY_MS;
    const useListing = scrapeConfig.use_listing !== false;
    const listingUrl = scrapeConfig.listing_url || BOXEMAG_LISTING_URL;
    const sitemapUrl = org.sitemap_url || BOXEMAG_SITEMAP_URL;

    const logId = crypto.randomUUID();
    await supabase.from('scrape_logs').insert({
      id: logId,
      organization_id: org.id,
      status: 'running',
    });

    let eventsFound = 0;
    let eventsNew = 0;
    let eventsUpdated = 0;
    const errors: string[] = [];

    try {
      const eventUrls = useListing
        ? await extractEventUrlsFromListing(listingUrl, crawlDelay)
        : await extractEventUrls(sitemapUrl, crawlDelay);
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

          const eventData = await scrapeEventPage(url, scrapeConfig);

          if (eventData) {
            eventData.source_url = url;
            eventData.last_seen_at = new Date().toISOString();
            eventData.organization_id = org.id;

            if (eventData.promoter) {
              await ensurePromoterExists(supabase, eventData.promoter);
            }

            console.log(`Inserting event: ${eventData.name} with date ${eventData.date_start}`);

            if (existing) {
              const { error: updateError } = await supabase
                .from('events')
                .update(eventData)
                .eq('id', existing.id);

              if (updateError) {
                console.error(`Failed to update event ${url}:`, updateError);
                errors.push(`Failed to update ${url}: ${updateError.message}`);
              } else {
                eventsUpdated++;
                console.log(`Successfully updated event: ${eventData.name}`);
              }
            } else {
              const { error: insertError } = await supabase
                .from('events')
                .insert(eventData);

              if (insertError) {
                console.error(`Failed to insert event ${url}:`, insertError);
                errors.push(`Failed to insert ${url}: ${insertError.message}`);
              } else {
                eventsNew++;
                console.log(`Successfully inserted event: ${eventData.name}`);
              }
            }
          } else {
            console.log(`No event data extracted from ${url}`);
          }

          await new Promise(resolve => setTimeout(resolve, crawlDelay));
        } catch (error) {
          errors.push(`Error scraping ${url}: ${error.message}`);
        }
      }

      await supabase
        .from('organizations')
        .update({ last_scraped_at: new Date().toISOString() })
        .eq('id', org.id);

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

async function extractEventUrlsFromListing(listingUrl: string, crawlDelay: number): Promise<string[]> {
  const urls: string[] = [];

  try {
    const response = await fetchWithRetry(listingUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      },
      timeout: 15000,
    });

    const $ = cheerio.load(response.data);

    $('a[href*="/evenement/"]').each((_, elem) => {
      const href = $(elem).attr('href');
      if (href && href.includes('/evenement/') && href !== '/evenement/' && !href.endsWith('/evenement')) {
        const fullUrl = href.startsWith('http') ? href : `https://boxemag.ouest-france.fr${href}`;
        if (!urls.includes(fullUrl)) {
          urls.push(fullUrl);
        }
      }
    });

    console.log(`Found ${urls.length} event URLs from listing page`);
  } catch (error) {
    console.error('Error extracting URLs from listing:', error.message);
  }

  return urls;
}

interface UrlWithLastMod {
  url: string;
  lastmod: Date | null;
}

async function extractEventUrls(sitemapIndexUrl: string, crawlDelay: number): Promise<string[]> {
  const urlsWithDates: UrlWithLastMod[] = [];

  try {
    const response = await fetchWithRetry(sitemapIndexUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/xml,text/xml,*/*',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Connection': 'keep-alive',
      },
      timeout: 15000,
    });

    const $ = cheerio.load(response.data, { xmlMode: true });
    const sitemapUrls: string[] = [];

    $('sitemap > loc').each((_, elem) => {
      const url = $(elem).text();
      if (url.includes('evenement')) {
        sitemapUrls.push(url);
      }
    });

    if (sitemapUrls.length === 0) {
      $('url').each((_, elem) => {
        const url = $('loc', elem).text();
        if (url.includes('evenement')) {
          const lastmodText = $('lastmod', elem).text();
          const lastmod = lastmodText ? new Date(lastmodText) : null;
          urlsWithDates.push({ url, lastmod: (lastmod && !isNaN(lastmod.getTime())) ? lastmod : null });
        }
      });

      const sortedUrls = urlsWithDates
        .sort((a, b) => {
          if (!a.lastmod && !b.lastmod) return 0;
          if (!a.lastmod) return 1;
          if (!b.lastmod) return -1;
          return b.lastmod.getTime() - a.lastmod.getTime();
        })
        .map(item => item.url);

      return sortedUrls;
    }

    for (const sitemapUrl of sitemapUrls) {
      try {
        await new Promise(resolve => setTimeout(resolve, crawlDelay));

        const sitemapResponse = await fetchWithRetry(sitemapUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/xml,text/xml,*/*',
            'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
            'Connection': 'keep-alive',
          },
          timeout: 15000,
        });

        const $sitemap = cheerio.load(sitemapResponse.data, { xmlMode: true });
        $sitemap('url').each((_, elem) => {
          const url = $sitemap('loc', elem).text();
          if (url.includes('evenement')) {
            const lastmodText = $sitemap('lastmod', elem).text();
            const lastmod = lastmodText ? new Date(lastmodText) : null;
            urlsWithDates.push({ url, lastmod: (lastmod && !isNaN(lastmod.getTime())) ? lastmod : null });
          }
        });
      } catch (error) {
        console.error(`Error fetching sitemap ${sitemapUrl}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error extracting URLs from sitemap:', error.message);
  }

  console.log(`Sorting ${urlsWithDates.length} URLs by lastmod (most recent first)...`);
  const sortedUrls = urlsWithDates
    .sort((a, b) => {
      if (!a.lastmod && !b.lastmod) return 0;
      if (!a.lastmod) return 1;
      if (!b.lastmod) return -1;
      return b.lastmod.getTime() - a.lastmod.getTime();
    });

  if (sortedUrls.length > 0) {
    const firstDate = sortedUrls[0].lastmod;
    const lastDate = sortedUrls[sortedUrls.length - 1].lastmod;
    console.log(`Lastmod range: ${lastDate?.toISOString().split('T')[0]} to ${firstDate?.toISOString().split('T')[0]}`);
    console.log(`Most recent update: ${firstDate?.toISOString()} for ${sortedUrls[0].url}`);
  }

  return sortedUrls.map(item => item.url);
}

async function scrapeEventPage(url: string, config: any): Promise<BoxemagEvent | null> {
  try {
    const response = await fetchWithRetry(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'max-age=0',
        'Referer': 'https://boxemag.ouest-france.fr',
      },
      timeout: 20000,
    });

    const $ = cheerio.load(response.data);
    const selectors = config.selectors || {};

    const title = $(selectors.title || 'h1.entry-title, h1, .article-title').first().text().trim() ||
                  $('meta[property="og:title"]').attr('content') ||
                  '';

    if (!title) {
      return null;
    }

    const description = $(selectors.description || '.entry-content, .article-content, [class*="content"]').first().text().trim() ||
                        $('meta[property="og:description"]').attr('content') ||
                        '';

    const imageUrl = $('meta[property="og:image"]').attr('content') ||
                     $(selectors.image || '.wp-post-image, .featured-image img').first().attr('src') ||
                     $('img').first().attr('src') ||
                     '';

    let dateStart: string | null = null;
    let dateFound = false;

    const dateText = $(selectors.date || 'li.item.date strong, .date-info, .entry-date, time, .article-date, [class*="date"], .eventdate').first().text().trim();

    console.log(`Trying to extract date from "${dateText}" for ${url}`);

    const frenchMonths: Record<string, string> = {
      'janvier': '01', 'février': '02', 'fevrier': '02', 'mars': '03', 'avril': '04', 'mai': '05', 'juin': '06',
      'juillet': '07', 'août': '08', 'aout': '08', 'septembre': '09', 'octobre': '10', 'novembre': '11', 'décembre': '12', 'decembre': '12'
    };

    if (dateText) {
      const dateMatch = dateText.match(/(\d{1,2})\s+([a-zûéè]+)\s+(\d{4})/i);
      if (dateMatch) {
        const day = dateMatch[1].padStart(2, '0');
        const monthName = dateMatch[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const year = dateMatch[3];
        const month = frenchMonths[monthName] || frenchMonths[dateMatch[2].toLowerCase()];

        if (month) {
          try {
            const parsed = new Date(`${year}-${month}-${day}`);
            if (!isNaN(parsed.getTime())) {
              dateStart = parsed.toISOString();
              dateFound = true;
              console.log(`Parsed date from text: ${dateStart}`);
            }
          } catch (e) {
            console.log(`Failed to parse French date "${dateText}" for ${url}`);
          }
        }
      }
    }

    if (!dateFound) {
      const structuredDate = $('script[type="application/ld+json"]').first().html();
      if (structuredDate) {
        try {
          const jsonLd = JSON.parse(structuredDate);
          const eventDate = jsonLd.startDate || jsonLd.datePublished;
          if (eventDate) {
            const parsed = new Date(eventDate);
            if (!isNaN(parsed.getTime())) {
              dateStart = parsed.toISOString();
              dateFound = true;
              console.log(`Parsed date from JSON-LD: ${dateStart}`);
            }
          }
        } catch (e) {
          console.log(`Failed to parse JSON-LD for ${url}`);
        }
      }
    }

    if (!dateFound) {
      const dateTimeAttr = $('time[datetime]').first().attr('datetime');
      if (dateTimeAttr) {
        try {
          const parsed = new Date(dateTimeAttr);
          if (!isNaN(parsed.getTime())) {
            dateStart = parsed.toISOString();
            dateFound = true;
            console.log(`Parsed date from datetime attr: ${dateStart}`);
          }
        } catch (e) {
          console.log(`Failed to parse datetime attr "${dateTimeAttr}" for ${url}`);
        }
      }
    }

    if (!dateFound) {
      const datePublished = $('meta[property="article:published_time"]').attr('content');
      if (datePublished) {
        try {
          const parsed = new Date(datePublished);
          if (!isNaN(parsed.getTime())) {
            dateStart = parsed.toISOString();
            dateFound = true;
            console.log(`Parsed date from meta tag: ${dateStart}`);
          }
        } catch (e) {
          console.log(`Failed to parse date published "${datePublished}" for ${url}`);
        }
      }
    }

    if (!dateFound) {
      $('[class*="date"]').each((_, elem) => {
        if (dateFound) return;
        const text = $(elem).text().trim();
        const match = text.match(/(\d{1,2})\s+([a-zûéè]+)\s+(\d{4})/i);
        if (match) {
          const day = match[1].padStart(2, '0');
          const monthName = match[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const year = match[3];
          const month = frenchMonths[monthName] || frenchMonths[match[2].toLowerCase()];
          if (month) {
            try {
              const parsed = new Date(`${year}-${month}-${day}`);
              if (!isNaN(parsed.getTime())) {
                dateStart = parsed.toISOString();
                dateFound = true;
                console.log(`Parsed date from element with date class: ${dateStart}`);
              }
            } catch (e) {
            }
          }
        }
      });
    }

    if (!dateFound || !dateStart) {
      console.log(`CRITICAL: No valid date found for ${url}, skipping event`);
      return null;
    }

    const city = $(selectors.city || '.event-city, [class*="ville"]').first().text().trim() || undefined;
    const location = $(selectors.location || '.event-location, [class*="lieu"]').first().text().trim() || undefined;

    const categoryText = $(selectors.category || '.category, [rel="category"], .article-category').first().text().trim().toLowerCase();

    let category = 'Combat';
    let eventType = 'sport';

    if (categoryText) {
      if (categoryText.includes('mma') || categoryText.includes('arts martiaux')) {
        category = 'MMA';
      } else if (categoryText.includes('boxe') || categoryText.includes('boxing')) {
        category = 'Boxe';
      } else if (categoryText.includes('kickboxing') || categoryText.includes('muay thai')) {
        category = 'Kickboxing';
      } else {
        category = categoryText.charAt(0).toUpperCase() + categoryText.slice(1);
      }
    }

    let promoter: string | undefined = undefined;
    $('li strong').each((_, elem) => {
      const text = $(elem).text().trim();
      if (text.includes('Organisation')) {
        const parent = $(elem).parent();
        const link = parent.find('a').first();
        const orgName = link.text().trim();
        if (orgName) {
          promoter = orgName;
          console.log(`Extracted promoter: ${promoter}`);
        }
      }
    });

    const event: BoxemagEvent = {
      source_url: url,
      name: title,
      description: description || undefined,
      category: category,
      event_type: eventType,
      city: city,
      venue: location,
      date_start: dateStart,
      image_url: imageUrl || undefined,
      last_seen_at: new Date().toISOString(),
      promoter: promoter,
    };

    return event;
  } catch (error) {
    console.error(`Error scraping event page ${url}:`, error.message);
    return null;
  }
}
