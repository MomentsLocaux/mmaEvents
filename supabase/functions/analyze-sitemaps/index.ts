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

const organizations = [
  { slug: 'pfl', name: 'PFL', url: 'https://pflmma.com/sitemap.xml' },
  { slug: 'one-championship', name: 'ONE', url: 'https://www.onefc.com/sitemap.xml' },
  { slug: 'aca', name: 'ACA', url: 'https://aca-mma.com/sitemap.xml' },
  { slug: 'brave-cf', name: 'Brave CF', url: 'https://www.bravecf.com/sitemap.xml' },
  { slug: 'hexagone-mma', name: 'Hexagone', url: 'https://hexagonemma.com/sitemap.xml' },
  { slug: 'ares-fc', name: 'ARES FC', url: 'https://aresfc.com/sitemap.xml' },
];

const eventPatterns: Record<string, RegExp[]> = {
  'pfl': [/\/events?\//i, /\/fight\//i, /pfl-\d+/i],
  'one-championship': [/\/events?\//i, /\/cards?\//i],
  'brave-cf': [/\/events?\//i, /brave-\d+/i],
  'aca': [/\/events?\//i, /aca-\d+/i],
  'hexagone-mma': [/\/events?\//i, /\/combat/i],
  'ares-fc': [/\/events?\//i, /ares-\d+/i],
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const results: any[] = [];

  try {
    for (const org of organizations) {
      const orgResult: any = {
        slug: org.slug,
        name: org.name,
        url: org.url,
      };

      try {
        const response = await fetch(org.url, {
          headers: HEADERS,
          signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
          orgResult.error = `HTTP ${response.status}`;
          results.push(orgResult);
          continue;
        }

        const xml = await response.text();
        const $ = cheerio.load(xml, { xmlMode: true });

        const sitemapUrls: string[] = [];
        $('sitemap > loc').each((_, elem) => {
          sitemapUrls.push($(elem).text());
        });

        if (sitemapUrls.length > 0) {
          orgResult.type = 'index';
          orgResult.subSitemaps = sitemapUrls.length;
          orgResult.sampleSubSitemaps = sitemapUrls.slice(0, 3);

          const subResponse = await fetch(sitemapUrls[0], {
            headers: HEADERS,
            signal: AbortSignal.timeout(15000),
          });

          const subXml = await subResponse.text();
          const $sub = cheerio.load(subXml, { xmlMode: true });

          const urls: string[] = [];
          $sub('url > loc').each((_, elem) => {
            urls.push($sub(elem).text());
          });

          orgResult.urlsInFirstSub = urls.length;
          orgResult.sampleUrls = urls.slice(0, 5);

          const patterns = eventPatterns[org.slug] || [/\/events?\//i];
          const matchingUrls = urls.filter(url =>
            patterns.some(pattern => pattern.test(url))
          );

          orgResult.matchingUrls = matchingUrls.length;
          orgResult.matchingExamples = matchingUrls.slice(0, 3);
          orgResult.patterns = patterns.map(p => p.toString());

        } else {
          orgResult.type = 'direct';
          const urls: string[] = [];
          $('url > loc').each((_, elem) => {
            urls.push($(elem).text());
          });

          orgResult.totalUrls = urls.length;
          orgResult.sampleUrls = urls.slice(0, 5);

          const patterns = eventPatterns[org.slug] || [/\/events?\//i];
          const matchingUrls = urls.filter(url =>
            patterns.some(pattern => pattern.test(url))
          );

          orgResult.matchingUrls = matchingUrls.length;
          orgResult.matchingExamples = matchingUrls.slice(0, 3);
          orgResult.patterns = patterns.map(p => p.toString());
        }

      } catch (error) {
        orgResult.error = error.message;
      }

      results.push(orgResult);
    }

    return new Response(
      JSON.stringify({ success: true, results }, null, 2),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});