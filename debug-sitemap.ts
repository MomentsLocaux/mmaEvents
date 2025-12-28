import * as cheerio from 'npm:cheerio@1.0.0-rc.12';

const sitemapUrl = 'https://www.ufc.com/sitemap.xml';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
};

try {
  console.log('Fetching sitemap:', sitemapUrl);
  const response = await fetch(sitemapUrl, {
    headers: HEADERS,
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch sitemap: ${response.status}`);
  }

  const xml = await response.text();
  console.log('Sitemap length:', xml.length);

  const $ = cheerio.load(xml, { xmlMode: true });

  const sitemapUrls: string[] = [];
  $('sitemap > loc').each((_, elem) => {
    const url = $(elem).text();
    sitemapUrls.push(url);
  });

  console.log(`Found ${sitemapUrls.length} sub-sitemaps`);
  console.log('First 10 sub-sitemaps:');
  sitemapUrls.slice(0, 10).forEach(url => console.log('  -', url));

  const eventSitemaps = sitemapUrls.filter(url =>
    url.includes('event') || url.includes('post') || url.includes('news')
  );
  console.log(`\nFiltered to ${eventSitemaps.length} event-related sitemaps`);
  eventSitemaps.slice(0, 5).forEach(url => console.log('  -', url));

  if (eventSitemaps.length > 0) {
    console.log('\nFetching first event sitemap...');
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

    console.log(`Found ${urls.length} URLs in first sub-sitemap`);
    console.log('First 10 URLs:');
    urls.slice(0, 10).forEach(url => console.log('  -', url));

    const eventUrls = urls.filter(url =>
      /\/event\//.test(url) || /ufc-\d+/.test(url) || /ufc-fight-night/i.test(url)
    );
    console.log(`\nFiltered to ${eventUrls.length} event URLs`);
    eventUrls.slice(0, 5).forEach(url => console.log('  -', url));
  }

} catch (error) {
  console.error('Error:', error);
}
