import * as cheerio from 'npm:cheerio@1.0.0-rc.12';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
};

function isEventUrl(url: string, orgSlug: string): boolean {
  const eventPatterns: Record<string, RegExp[]> = {
    'pfl': [/\/event\//i, /pfl-\w+/i],
    'one-championship': [/\/events\//, /one-\w+/i],
    'brave-cf': [/\/events?\//i, /brave-cf-\d+/i],
    'aca': [/\/tournamentprev\//i, /acb-\d+/i, /aca-\d+/i],
  };

  const patterns = eventPatterns[orgSlug] || [/\/events?\//i];
  return patterns.some(pattern => pattern.test(url));
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { website_url, org_slug } = await req.json();
    const urls: string[] = [];
    const log: string[] = [];

    log.push(`Fetching: ${website_url}`);
    const response = await fetch(website_url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    log.push(`HTML length: ${html.length}`);
    
    const $ = cheerio.load(html);

    let linksChecked = 0;
    let linksMatched = 0;

    $('a[href]').each((_, elem) => {
      let href = $(elem).attr('href');
      if (!href) return;

      linksChecked++;

      if (!href.startsWith('http')) {
        href = new URL(href, website_url).href;
      }

      if (isEventUrl(href, org_slug)) {
        urls.push(href);
        linksMatched++;
      }
    });

    log.push(`Total links checked: ${linksChecked}`);
    log.push(`Links matched: ${linksMatched}`);
    log.push(`Unique URLs: ${[...new Set(urls)].length}`);

    const uniqueUrls = [...new Set(urls)];

    return new Response(
      JSON.stringify({ 
        success: true, 
        log,
        urls: uniqueUrls.slice(0, 20),
        total_urls: uniqueUrls.length
      }, null, 2),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});