const axios = require('axios');
const cheerio = require('cheerio');

async function testBoxemagPage() {
  try {
    console.log('Fetching https://boxemag.ouest-france.fr/evenement/...\n');

    const response = await axios.get('https://boxemag.ouest-france.fr/evenement/', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      timeout: 15000,
    });

    const $ = cheerio.load(response.data);

    console.log('=== PAGE STRUCTURE ===\n');

    const articles = $('article, .post, .event-item, [class*="article"], [class*="post"], [class*="event"]');
    console.log(`Found ${articles.length} potential article containers\n`);

    if (articles.length > 0) {
      console.log('=== FIRST ARTICLE SAMPLE ===');
      const firstArticle = articles.first();
      console.log('HTML:', firstArticle.html().substring(0, 500), '...\n');

      const link = firstArticle.find('a[href*="evenement"]').first().attr('href');
      console.log('Event link:', link, '\n');

      const title = firstArticle.find('h1, h2, h3, .entry-title, [class*="title"]').first().text().trim();
      console.log('Title:', title, '\n');

      const date = firstArticle.find('time, .date, [class*="date"]').first().text().trim();
      console.log('Date text:', date, '\n');
    }

    const eventLinks = [];
    $('a[href*="/evenement/"]').each((i, elem) => {
      const href = $(elem).attr('href');
      if (href && href.includes('/evenement/') && !eventLinks.includes(href)) {
        eventLinks.push(href);
      }
    });

    console.log(`\n=== FOUND ${eventLinks.length} EVENT LINKS ===`);
    eventLinks.slice(0, 10).forEach((link, i) => {
      console.log(`${i + 1}. ${link}`);
    });

    if (eventLinks.length > 0) {
      console.log('\n=== TESTING FIRST EVENT PAGE ===');
      const firstEventUrl = eventLinks[0].startsWith('http')
        ? eventLinks[0]
        : `https://boxemag.ouest-france.fr${eventLinks[0]}`;

      console.log(`Fetching ${firstEventUrl}...\n`);

      const eventResponse = await axios.get(firstEventUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html',
          'Accept-Language': 'fr-FR,fr;q=0.9',
        },
        timeout: 15000,
      });

      const $event = cheerio.load(eventResponse.data);

      console.log('Title:', $event('h1').first().text().trim());
      console.log('\nDate selectors:');
      console.log('- li.item.date strong:', $event('li.item.date strong').text().trim());
      console.log('- time:', $event('time').text().trim());
      console.log('- time[datetime]:', $event('time[datetime]').attr('datetime'));
      console.log('- .entry-date:', $event('.entry-date').text().trim());

      const jsonLd = $event('script[type="application/ld+json"]').first().html();
      if (jsonLd) {
        console.log('\nJSON-LD found:');
        try {
          const parsed = JSON.parse(jsonLd);
          console.log(JSON.stringify(parsed, null, 2).substring(0, 500));
        } catch (e) {
          console.log('Could not parse JSON-LD');
        }
      }
    }

  } catch (error) {
    console.error('Error:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Headers:', error.response.headers);
    }
  }
}

testBoxemagPage();
