import * as cheerio from 'npm:cheerio@1.0.0-rc.12';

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

async function analyzeSitemap(org: typeof organizations[0]) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`${org.name.toUpperCase()} (${org.slug})`);
  console.log(`${'='.repeat(60)}`);

  try {
    const response = await fetch(org.url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      console.log(`❌ HTTP ${response.status}`);
      return;
    }

    const xml = await response.text();
    const $ = cheerio.load(xml, { xmlMode: true });

    const sitemapUrls: string[] = [];
    $('sitemap > loc').each((_, elem) => {
      sitemapUrls.push($(elem).text());
    });

    if (sitemapUrls.length > 0) {
      console.log(`📦 Sitemap index with ${sitemapUrls.length} sub-sitemaps`);
      console.log(`First 5 sub-sitemaps:`);
      sitemapUrls.slice(0, 5).forEach(url => console.log(`  - ${url}`));

      console.log(`\nAnalyzing first sub-sitemap...`);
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

      console.log(`📄 Found ${urls.length} URLs in first sub-sitemap`);
      console.log(`Sample URLs (first 10):`);
      urls.slice(0, 10).forEach(url => console.log(`  ${url}`));

      const patterns = eventPatterns[org.slug] || [/\/events?\//i];
      const matchingUrls = urls.filter(url =>
        patterns.some(pattern => pattern.test(url))
      );

      console.log(`\n✅ Matching event URLs: ${matchingUrls.length}`);
      if (matchingUrls.length > 0) {
        console.log(`Examples:`);
        matchingUrls.slice(0, 5).forEach(url => console.log(`  ${url}`));
      } else {
        console.log(`❌ NO MATCHES - Current patterns:`);
        patterns.forEach(p => console.log(`  ${p}`));
      }

    } else {
      const urls: string[] = [];
      $('url > loc').each((_, elem) => {
        urls.push($(elem).text());
      });

      console.log(`📄 Direct sitemap with ${urls.length} URLs`);
      console.log(`Sample URLs (first 10):`);
      urls.slice(0, 10).forEach(url => console.log(`  ${url}`));

      const patterns = eventPatterns[org.slug] || [/\/events?\//i];
      const matchingUrls = urls.filter(url =>
        patterns.some(pattern => pattern.test(url))
      );

      console.log(`\n✅ Matching event URLs: ${matchingUrls.length}`);
      if (matchingUrls.length > 0) {
        console.log(`Examples:`);
        matchingUrls.slice(0, 5).forEach(url => console.log(`  ${url}`));
      } else {
        console.log(`❌ NO MATCHES - Current patterns:`);
        patterns.forEach(p => console.log(`  ${p}`));
      }
    }

  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
  }
}

for (const org of organizations) {
  await analyzeSitemap(org);
  await new Promise(resolve => setTimeout(resolve, 1000));
}
