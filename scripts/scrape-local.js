import { createClient } from '@supabase/supabase-js';
import * as cheerio from 'cheerio';
import fetch from 'node-fetch';

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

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

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function extractEventUrls(sitemapUrl, orgSlug, maxPages = 10) {
  const urls = [];

  try {
    console.log(`  Fetching sitemap: ${sitemapUrl}`);
    const response = await fetch(sitemapUrl, { headers: HEADERS });

    if (!response.ok) {
      throw new Error(`Failed to fetch sitemap: ${response.status}`);
    }

    const xml = await response.text();
    const $ = cheerio.load(xml, { xmlMode: true });

    const allSitemapUrls = [];
    $('sitemap > loc').each((_, elem) => {
      allSitemapUrls.push($(elem).text());
    });

    const filteredSitemapUrls = allSitemapUrls.filter(url =>
      url.includes('event') || url.includes('post') || url.includes('news')
    );

    const sitemapUrls = filteredSitemapUrls.length > 0 ? filteredSitemapUrls : allSitemapUrls.slice(0, maxPages);

    console.log(`  Found ${sitemapUrls.length} sub-sitemaps to process`);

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
        console.log(`  Processing sub-sitemap: ${subSitemapUrl}`);
        const subResponse = await fetch(subSitemapUrl, { headers: HEADERS });

        if (!subResponse.ok) {
          console.log(`    Skipped (HTTP ${subResponse.status})`);
          continue;
        }

        const subXml = await subResponse.text();
        const $sub = cheerio.load(subXml, { xmlMode: true });

        let count = 0;
        $sub('url > loc').each((_, elem) => {
          const url = $sub(elem).text();
          if (isEventUrl(url, orgSlug)) {
            urls.push(url);
            count++;
          }
        });

        console.log(`    Found ${count} event URLs`);
        await sleep(1000);
      } catch (error) {
        console.error(`    Error: ${error.message}`);
      }
    }
  } catch (error) {
    console.error(`  Error extracting event URLs: ${error.message}`);
  }

  return urls;
}

function isEventUrl(url, orgSlug) {
  const excludePatterns = [/\/news\//, /\/video\//, /\/athlete\//, /\/rankings\//, /sweepstakes/i];
  if (excludePatterns.some(pattern => pattern.test(url))) {
    return false;
  }

  const eventPatterns = {
    'ufc': [/\/event\//],
    'pfl': [/\/events\//],
    'one-championship': [/\/events\//],
    'brave-cf': [/\/events?\//i],
    'aca': [/\/events?\//i],
    'hexagone-mma': [/\/events?\//i],
    'ares-fc': [/\/blogs\/news\//i, /ares-fc/i, /\/events?\//i],
  };

  const patterns = eventPatterns[orgSlug] || [/\/events?\//i];
  return patterns.some(pattern => pattern.test(url));
}

async function scrapeEventPage(url, orgSlug) {
  try {
    const response = await fetch(url, {
      headers: { ...HEADERS, 'Referer': new URL(url).origin },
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

    const dateText =
      $('.event-date, [class*="date"], time[datetime]').first().attr('datetime') ||
      $('.event-date, [class*="date"], time').first().text().trim() ||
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

    const venue = $('.venue, [class*="venue"], [class*="location"]').first().text().trim();
    const city = $('.city, [class*="city"]').first().text().trim();
    const country = $('.country, [class*="country"]').first().text().trim();

    return {
      source_url: url,
      name,
      date_start: dateStart,
      venue: venue || undefined,
      city: city || undefined,
      country: country || undefined,
      image_url: imageUrl || undefined,
    };
  } catch (error) {
    console.error(`    Error scraping page: ${error.message}`);
    return null;
  }
}

async function scrapeFightCard(url, orgSlug, eventId) {
  const fights = [];

  try {
    const response = await fetch(url, {
      headers: { ...HEADERS, 'Referer': new URL(url).origin },
    });

    if (!response.ok) return fights;

    const html = await response.text();
    const $ = cheerio.load(html);

    let boutOrder = 0;
    let currentSection = 'main';

    if (orgSlug === 'ufc') {
      $('.c-listing-fight').each((index, elem) => {
        const $fight = $(elem);

        const sectionHeader = $fight.prevAll('h2, h3, .c-card-event-fight__headline').first().text().toLowerCase();
        if (sectionHeader.includes('prelim') || sectionHeader.includes('early')) {
          currentSection = 'prelims';
        } else if (sectionHeader.includes('main card')) {
          currentSection = 'main';
        }

        const $redCorner = $fight.find('.c-listing-fight__corner-name--red');
        const $blueCorner = $fight.find('.c-listing-fight__corner-name--blue');

        const redGiven = $redCorner.find('.c-listing-fight__corner-given-name').text().trim();
        const redFamily = $redCorner.find('.c-listing-fight__corner-family-name').text().trim();
        const fighterRed = (redGiven + ' ' + redFamily).trim();

        const blueGiven = $blueCorner.find('.c-listing-fight__corner-given-name').text().trim();
        const blueFamily = $blueCorner.find('.c-listing-fight__corner-family-name').text().trim();
        const fighterBlue = (blueGiven + ' ' + blueFamily).trim();

        if (!fighterRed || !fighterBlue) return;

        const weightClass = $fight.find('.c-listing-fight__class-text').text().trim();
        const isTitleFight = $fight.find('.c-listing-fight__title-notes').text().toLowerCase().includes('title');
        const isMainEvent = index === 0;

        fights.push({
          event_id: eventId,
          fighter_red: fighterRed,
          fighter_blue: fighterBlue,
          weight_class: weightClass || undefined,
          bout_order: boutOrder++,
          card_section: currentSection,
          is_title_fight: isTitleFight,
          is_main_event: isMainEvent,
          rounds: isTitleFight || isMainEvent ? 5 : 3,
        });
      });
    } else {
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
    }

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
    console.error(`    Error scraping fight card: ${error.message}`);
  }

  return fights;
}

async function scrapeOrganization(orgSlug) {
  console.log(`\n🥊 Starting scrape for: ${orgSlug}\n`);

  const { data: org, error: orgError } = await supabase
    .from('organizations')
    .select('*')
    .eq('slug', orgSlug)
    .eq('enabled', true)
    .maybeSingle();

  if (orgError || !org) {
    console.error(`❌ Organization not found: ${orgSlug}`);
    return;
  }

  console.log(`📋 Organization: ${org.name}`);
  console.log(`🌐 Website: ${org.website}`);
  console.log(`⏱️  Rate limit: ${org.rate_limit_ms}ms\n`);

  let eventsFound = 0;
  let eventsNew = 0;
  let eventsUpdated = 0;
  let fightsCreated = 0;

  const eventUrls = await extractEventUrls(org.sitemap_url, org.slug);
  eventsFound = eventUrls.length;

  console.log(`\n✅ Found ${eventsFound} event URLs\n`);

  for (let i = 0; i < eventUrls.length; i++) {
    const url = eventUrls[i];
    console.log(`[${i + 1}/${eventUrls.length}] Processing: ${url}`);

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

        let eventId;

        if (existing) {
          await supabase
            .from('events')
            .update(eventData)
            .eq('id', existing.id);
          eventId = existing.id;
          eventsUpdated++;
          console.log(`  ✓ Updated event`);
        } else {
          const { data: newEvent, error: insertError } = await supabase
            .from('events')
            .insert(eventData)
            .select('id')
            .single();

          if (insertError) throw insertError;
          eventId = newEvent.id;
          eventsNew++;
          console.log(`  ✓ Created new event`);
        }

        const fights = await scrapeFightCard(url, org.slug, eventId);
        if (fights.length > 0) {
          await supabase.from('fights').delete().eq('event_id', eventId);
          await supabase.from('fights').insert(fights);
          fightsCreated += fights.length;
          console.log(`  ✓ Created ${fights.length} fights`);
        }
      }

      await sleep(org.rate_limit_ms);
    } catch (error) {
      console.error(`  ❌ Error: ${error.message}`);
    }
  }

  await supabase
    .from('organizations')
    .update({ last_scraped_at: new Date().toISOString() })
    .eq('id', org.id);

  console.log(`\n📊 Summary:`);
  console.log(`  Events found: ${eventsFound}`);
  console.log(`  Events new: ${eventsNew}`);
  console.log(`  Events updated: ${eventsUpdated}`);
  console.log(`  Fights created: ${fightsCreated}`);
  console.log(`\n✅ Scraping completed!\n`);
}

const orgSlug = process.argv[2];

if (!orgSlug) {
  console.error('Usage: node scripts/scrape-local.js <organization-slug>');
  console.error('Example: node scripts/scrape-local.js ufc');
  process.exit(1);
}

scrapeOrganization(orgSlug).catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
