import { createClient } from 'npm:@supabase/supabase-js@2';
import * as cheerio from 'npm:cheerio@1.0.0-rc.12';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const HEADERS = {
  'User-Agent': USER_AGENT,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9,fr;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Cache-Control': 'max-age=0',
};

interface Organization {
  id: string;
  slug: string;
  name: string;
  website: string;
  country: string;
  rate_limit_ms: number;
  sitemap_url: string;
  enabled: boolean;
}

interface EventData {
  organization_id: string;
  source_url: string;
  name: string;
  date_start: string;
  date_end?: string;
  venue?: string;
  city?: string;
  country?: string;
  image_url?: string;
}

interface FightData {
  event_id: string;
  fighter_red: string;
  fighter_blue: string;
  weight_class?: string;
  bout_order: number;
  card_section?: string;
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

    const { organization_slug, max_events = 20 } = await req.json();

    const { data: organizations, error: orgError } = await supabase
      .from('organizations')
      .select('*')
      .eq('enabled', true)
      .order('name');

    if (orgError) {
      throw orgError;
    }

    const orgsToScrape = organization_slug
      ? organizations.filter((o: Organization) => o.slug === organization_slug)
      : organizations;

    if (orgsToScrape.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No organizations found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const results = [];

    for (const org of orgsToScrape) {
      console.log(`Starting scrape for ${org.name}`);
      
      let eventsFound = 0;
      let eventsNew = 0;
      let eventsUpdated = 0;
      let fightsCreated = 0;
      const errors: string[] = [];

      try {
        let eventUrls: string[] = [];

        if (org.sitemap_url) {
          try {
            eventUrls = await extractEventUrls(org.sitemap_url, org.slug);
            console.log(`Found ${eventUrls.length} URLs via sitemap for ${org.name}`);
          } catch (error) {
            console.log(`Sitemap failed for ${org.name}: ${error.message}, trying homepage scraping`);
            eventUrls = await extractEventUrlsFromHomepage(org.website, org.slug);
            console.log(`Found ${eventUrls.length} URLs via homepage for ${org.name}`);
          }
        } else {
          console.log(`No sitemap for ${org.name}, scraping homepage`);
          eventUrls = await extractEventUrlsFromHomepage(org.website, org.slug);
          console.log(`Found ${eventUrls.length} URLs via homepage for ${org.name}`);
        }

        eventsFound = eventUrls.length;
        const limitedUrls = eventUrls.slice(0, max_events);
        console.log(`Processing ${limitedUrls.length} events for ${org.name}`);

        for (const url of limitedUrls) {
          try {
            const { data: existing } = await supabase
              .from('events')
              .select('id')
              .eq('source_url', url)
              .maybeSingle();

            const eventData = await scrapeEventPage(url, org.slug);

            if (eventData) {
              eventData.organization_id = org.id;
              eventData.source_url = url;

              let eventId: string;

              if (existing) {
                await supabase
                  .from('events')
                  .update(eventData)
                  .eq('id', existing.id);
                eventId = existing.id;
                eventsUpdated++;
              } else {
                const { data: newEvent, error: insertError } = await supabase
                  .from('events')
                  .insert(eventData)
                  .select('id')
                  .single();
                
                if (insertError) throw insertError;
                eventId = newEvent.id;
                eventsNew++;
              }

              const fights = await scrapeFightCard(url, org.slug, eventId);
              if (fights.length > 0) {
                await supabase.from('fights').delete().eq('event_id', eventId);
                await supabase.from('fights').insert(fights);
                fightsCreated += fights.length;
              }
            }

            await sleep(org.rate_limit_ms);
          } catch (error) {
            errors.push(`Error scraping ${url}: ${error.message}`);
            console.error(`Error scraping ${url}:`, error);
          }
        }

        await supabase
          .from('organizations')
          .update({ last_scraped_at: new Date().toISOString() })
          .eq('id', org.id);

        results.push({
          organization: org.name,
          success: true,
          events_found: eventsFound,
          events_new: eventsNew,
          events_updated: eventsUpdated,
          fights_created: fightsCreated,
          errors: errors.length > 0 ? errors : undefined,
        });
      } catch (error) {
        console.error(`Error processing ${org.name}:`, error);
        results.push({
          organization: org.name,
          success: false,
          error: error.message,
        });
      }
    }

    return new Response(
      JSON.stringify({ success: true, results }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Scraping error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function extractEventUrlsFromHomepage(websiteUrl: string, orgSlug: string): Promise<string[]> {
  const urls: string[] = [];

  try {
    const response = await fetch(websiteUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch homepage: ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    $('a[href]').each((_, elem) => {
      let href = $(elem).attr('href');
      if (!href) return;

      if (!href.startsWith('http')) {
        href = new URL(href, websiteUrl).href;
      }

      if (isEventUrl(href, orgSlug)) {
        urls.push(href);
      }
    });

    return [...new Set(urls)];
  } catch (error) {
    console.error(`Error scraping homepage ${websiteUrl}:`, error.message);
    return [];
  }
}

async function extractEventUrls(sitemapUrl: string, orgSlug: string): Promise<string[]> {
  const urls: string[] = [];

  try {
    const response = await fetch(sitemapUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch sitemap: ${response.status}`);
    }

    const xml = await response.text();
    const $ = cheerio.load(xml, { xmlMode: true });

    const allSitemapUrls: string[] = [];
    $('sitemap > loc').each((_, elem) => {
      allSitemapUrls.push($(elem).text());
    });

    const filteredSitemapUrls = allSitemapUrls.filter(url =>
      url.includes('event') || url.includes('post') || url.includes('news')
    );

    const sitemapUrls = filteredSitemapUrls.length > 0 ? filteredSitemapUrls : allSitemapUrls.slice(0, 10);

    if (sitemapUrls.length === 0) {
      $('url > loc').each((_, elem) => {
        const url = $(elem).text();
        if (isEventUrl(url, orgSlug)) {
          urls.push(url);
        }
      });
      return urls;
    }

    for (const subSitemapUrl of sitemapUrls) {
      try {
        const subResponse = await fetch(subSitemapUrl, {
          headers: HEADERS,
          signal: AbortSignal.timeout(15000),
        });

        if (!subResponse.ok) continue;

        const subXml = await subResponse.text();
        const $sub = cheerio.load(subXml, { xmlMode: true });
        
        $sub('url > loc').each((_, elem) => {
          const url = $sub(elem).text();
          if (isEventUrl(url, orgSlug)) {
            urls.push(url);
          }
        });

        await sleep(1000);
      } catch (error) {
        console.error(`Error fetching sub-sitemap ${subSitemapUrl}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Error extracting event URLs:', error);
  }

  return urls;
}

function isEventUrl(url: string, orgSlug: string): boolean {
  const eventPatterns: Record<string, RegExp[]> = {
    'ufc': [/\/event\//, /ufc-\d+/, /ufc-fight-night/i],
    'pfl': [/\/event\//i, /pfl-\w+/i],
    'one-championship': [/\/events\//, /one-\w+/i],
    'brave-cf': [/\/events\/brave-cf-\d+/i],
    'aca': [/\/tournamentprev\//i, /acb-\d+/i, /aca-\d+/i],
    'hexagone-mma': [/\/events?\//i, /hexagone/i],
    'ares-fc': [/\/blogs\/news\//i, /ares-fc/i, /\/events?\//i],
    'ksw': [/\/en\/events?\//i, /\/pl\/events?\//i, /ksw-\d+/i],
    'rizin': [/\/events?\//i, /rizin-\d+/i, /\/schedule\//i],
  };

  const patterns = eventPatterns[orgSlug] || [/\/events?\//i];
  return patterns.some(pattern => pattern.test(url));
}

async function scrapeEventPage(url: string, orgSlug: string): Promise<EventData | null> {
  try {
    const response = await fetch(url, {
      headers: { ...HEADERS, 'Referer': new URL(url).origin },
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const name =
      $('h1').first().text().trim() ||
      $('meta[property="og:title"]').attr('content') ||
      '';

    if (!name) return null;

    const imageUrl =
      $('meta[property="og:image"]').attr('content') ||
      $('.event-image img, .featured-image img').first().attr('src') ||
      $('img[class*="hero"]').first().attr('src') ||
      '';

    const dateStart = extractEventDate($, orgSlug);

    const venue = $('.venue, [class*="venue"], [class*="location"]').first().text().trim();
    const city = $('.city, [class*="city"]').first().text().trim();
    const country = $('.country, [class*="country"]').first().text().trim();

    return {
      organization_id: '',
      source_url: url,
      name,
      date_start: dateStart,
      venue: venue || undefined,
      city: city || undefined,
      country: country || undefined,
      image_url: imageUrl || undefined,
    };
  } catch (error) {
    console.error(`Error scraping event page ${url}:`, error.message);
    return null;
  }
}

function extractEventDate($: any, orgSlug: string): string {
  let dateText = '';

  if (orgSlug === 'brave-cf') {
    const jsonLd = $('script[type="application/ld+json"]').html();
    if (jsonLd) {
      try {
        const data = JSON.parse(jsonLd);
        if (data.startDate) {
          const parsed = parseEventDate(data.startDate);
          if (parsed && parsed.getFullYear() >= 2020 && parsed.getFullYear() <= 2030) {
            return parsed.toISOString();
          }
        }
      } catch (e) {
        console.error('Error parsing JSON-LD:', e);
      }
    }

    const eventDateSpan = $('span:contains("Event Date:")').parent().text();
    if (eventDateSpan) {
      const match = eventDateSpan.match(/Event Date:\s*(.+)/);
      if (match) {
        const parsed = parseEventDate(match[1].trim());
        if (parsed && parsed.getFullYear() >= 2020 && parsed.getFullYear() <= 2030) {
          return parsed.toISOString();
        }
      }
    }
  }

  const orgDateSelectors: Record<string, string[]> = {
    'pfl': [
      '.event-header__date',
      '[class*="event"] [class*="date"]:not([class*="publish"])',
      'time[datetime]',
      '.date'
    ],
    'one-championship': [
      '.event-info__date',
      '[class*="event-date"]',
      'time[datetime]',
      '.info-date'
    ],
    'brave-cf': [
      '.event-date',
      '[class*="event"] time',
      '.fight-date',
      'time[datetime]'
    ],
    'aca': [
      '.event-info .date',
      '[class*="event-date"]',
      'time[datetime]',
      '.date-info'
    ],
    'hexagone-mma': [
      '.event-date',
      '[data-date]',
      'time[datetime]',
      '[class*="date"]:not([class*="publish"])'
    ],
    'ares-fc': [
      '.article__date',
      'time[datetime]',
      '[class*="event"] [class*="date"]',
      '.event-info .date'
    ],
    'ksw': [
      '.event-date',
      '[class*="event"] [class*="date"]',
      'time[datetime]',
      '.date-box'
    ],
    'rizin': [
      '.schedule-date',
      '.event-date',
      'time[datetime]',
      '[class*="date"]:not([class*="publish"])'
    ]
  };

  const selectors = orgDateSelectors[orgSlug] || [
    '.event-date',
    '[class*="event"] [class*="date"]:not([class*="publish"])',
    'time[datetime]',
    '.date'
  ];

  for (const selector of selectors) {
    const elem = $(selector).first();
    if (elem.length > 0) {
      dateText = elem.attr('datetime') || elem.text().trim();
      if (dateText) {
        const parsed = parseEventDate(dateText);
        if (parsed && parsed.getFullYear() >= 2020 && parsed.getFullYear() <= 2030) {
          return parsed.toISOString();
        }
      }
    }
  }

  const allText = $('body').text();
  const datePatterns = [
    /(?:date|event):\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    /(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/i,
    /(\d{4}-\d{2}-\d{2})/
  ];

  for (const pattern of datePatterns) {
    const match = allText.match(pattern);
    if (match) {
      const parsed = parseEventDate(match[1]);
      if (parsed && parsed.getFullYear() >= 2020 && parsed.getFullYear() <= 2030) {
        return parsed.toISOString();
      }
    }
  }

  return new Date().toISOString();
}

function parseEventDate(dateStr: string): Date | null {
  try {
    const cleanDate = dateStr.replace(/[^\w\s\-\/:.]/g, '').trim();
    const parsed = new Date(cleanDate);

    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
    const euroFormat = cleanDate.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
    if (euroFormat) {
      const day = parseInt(euroFormat[1]);
      const month = parseInt(euroFormat[2]) - 1;
      const year = parseInt(euroFormat[3]);
      if (day <= 31 && month <= 11) {
        return new Date(year, month, day);
      }
    }

    return null;
  } catch {
    return null;
  }
}

async function scrapeFightCard(url: string, orgSlug: string, eventId: string): Promise<FightData[]> {
  const fights: FightData[] = [];

  try {
    const response = await fetch(url, {
      headers: { ...HEADERS, 'Referer': new URL(url).origin },
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) return fights;

    const html = await response.text();
    const $ = cheerio.load(html);

    let boutOrder = 0;
    let currentSection = 'main';

    $('.fight, .bout, [class*="fight-card"] > div, .card-segment').each((index, elem) => {
      const $fight = $(elem);

      const sectionHeader = $fight.prevAll('h2, h3, .section-title').first().text().toLowerCase();
      if (sectionHeader.includes('prelim')) {
        currentSection = 'prelims';
      } else if (sectionHeader.includes('main card')) {
        currentSection = 'main';
      }

      const fighterRed = $fight.find('.fighter-red, .fighter-1, .fighter:first').text().trim() ||
                        $fight.find('[class*="fighter"]').first().text().trim();
      const fighterBlue = $fight.find('.fighter-blue, .fighter-2, .fighter:last').text().trim() ||
                          $fight.find('[class*="fighter"]').last().text().trim();

      if (!fighterRed || !fighterBlue || fighterRed === fighterBlue) return;

      const weightClass = $fight.find('.weight-class, [class*="weight"]').first().text().trim();
      const isTitleFight = $fight.text().toLowerCase().includes('title') || 
                          $fight.find('.title-fight, .championship').length > 0;
      const isMainEvent = index === 0 || $fight.hasClass('main-event');

      const roundsText = $fight.find('[class*="round"]').text();
      let rounds = 3;
      if (isTitleFight || isMainEvent) rounds = 5;
      const roundsMatch = roundsText.match(/(\d+)\s*rounds?/i);
      if (roundsMatch) rounds = parseInt(roundsMatch[1]);

      fights.push({
        event_id: eventId,
        fighter_red: fighterRed,
        fighter_blue: fighterBlue,
        weight_class: weightClass || undefined,
        bout_order: boutOrder++,
        card_section: currentSection,
        is_title_fight: isTitleFight,
        is_main_event: isMainEvent,
        rounds,
      });
    });

    if (fights.length === 0) {
      const fightTexts = $('p, div').filter((_, elem) => {
        const text = $(elem).text();
        return text.includes(' vs ') || text.includes(' vs. ');
      });

      fightTexts.each((index, elem) => {
        const text = $(elem).text().trim();
        const match = text.match(/([\w\s]+?)\s+vs\.?\s+([\w\s]+)/i);
        if (match) {
          fights.push({
            event_id: eventId,
            fighter_red: match[1].trim(),
            fighter_blue: match[2].trim(),
            bout_order: index,
            is_title_fight: text.toLowerCase().includes('title'),
            is_main_event: index === 0,
            rounds: text.toLowerCase().includes('title') ? 5 : 3,
          });
        }
      });
    }
  } catch (error) {
    console.error(`Error scraping fight card for ${url}:`, error.message);
  }

  return fights;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}