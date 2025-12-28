import * as cheerio from 'npm:cheerio@1.0.0-rc.12';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const sitemapUrl = 'https://www.ufc.com/sitemap.xml';
    const log: string[] = [];

    log.push(`Fetching sitemap: ${sitemapUrl}`);
    const response = await fetch(sitemapUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch sitemap: ${response.status}`);
    }

    const xml = await response.text();
    log.push(`Sitemap length: ${xml.length}`);

    const $ = cheerio.load(xml, { xmlMode: true });

    const sitemapUrls: string[] = [];
    $('sitemap > loc').each((_, elem) => {
      const url = $(elem).text();
      sitemapUrls.push(url);
    });

    log.push(`Found ${sitemapUrls.length} sub-sitemaps`);
    log.push('First 10 sub-sitemaps:');
    sitemapUrls.slice(0, 10).forEach(url => log.push(`  - ${url}`));

    const eventSitemaps = sitemapUrls.filter(url =>
      url.includes('event') || url.includes('post') || url.includes('news')
    );
    log.push(`\nFiltered to ${eventSitemaps.length} event-related sitemaps`);
    eventSitemaps.slice(0, 5).forEach(url => log.push(`  - ${url}`));

    if (eventSitemaps.length > 0) {
      log.push('\nFetching first event sitemap...');
      const subResponse = await fetch(eventSitemaps[0], {
        headers: HEADERS,
        signal: AbortSignal.timeout(15000),
      });

      const subXml = await subResponse.text();
      const $sub = cheerio.load(subXml, { xmlMode: true });

      const urls: string[] = [];
      $sub('url > loc').each((_, elem) => {
        urls.push($sub(elem).text());
      });

      log.push(`Found ${urls.length} URLs in first sub-sitemap`);
      log.push('First 10 URLs:');
      urls.slice(0, 10).forEach(url => log.push(`  - ${url}`));

      const eventUrls = urls.filter(url =>
        /\/event\//.test(url) || /ufc-\d+/.test(url) || /ufc-fight-night/i.test(url)
      );
      log.push(`\nFiltered to ${eventUrls.length} event URLs`);
      eventUrls.slice(0, 5).forEach(url => log.push(`  - ${url}`));
    }

    return new Response(
      JSON.stringify({ success: true, log }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
