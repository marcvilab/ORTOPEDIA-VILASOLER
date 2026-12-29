import * as cheerio from 'cheerio';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = 'https://www.ortopediasoler.cat';

async function fetchHtml(url: string) {
  const start = Date.now();
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'OrtopediaSolerCatalogAudit/1.0 (+https://www.ortopediasoler.cat)',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
    redirect: 'follow',
  });
  const html = await res.text();
  const ms = Date.now() - start;
  return {
    url: res.url,
    status: res.status,
    ms,
    headers: {
      contentType: res.headers.get('content-type'),
      etag: res.headers.get('etag'),
      lastModified: res.headers.get('last-modified'),
    },
    html,
  };
}

async function main() {
  const caHome = await fetchHtml(`${BASE_URL}/ca/`);
  const esHome = await fetchHtml(`${BASE_URL}/es/`);

  const $ca = cheerio.load(caHome.html);
  const $es = cheerio.load(esHome.html);

  const generator = $ca('meta[name="generator"]').attr('content') ?? 'unknown';
  const hreflangs = $ca('link[rel="alternate"]')
    .map((_, el) => ({
      hreflang: $ca(el).attr('hreflang'),
      href: $ca(el).attr('href'),
    }))
    .get();

  // Extract category links from menu / page
  const caLinks = new Set<string>();
  $ca('a[href]').each((_, el) => {
    const href = $ca(el).attr('href');
    if (href && (href.includes('ortopediasoler.cat/ca/') || href.startsWith('/ca/'))) {
      const full = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      caLinks.add(full.split('#')[0]!);
    }
  });

  const esLinks = new Set<string>();
  $es('a[href]').each((_, el) => {
    const href = $es(el).attr('href');
    if (href && (href.includes('ortopediasoler.cat/es/') || href.startsWith('/es/'))) {
      const full = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      esLinks.add(full.split('#')[0]!);
    }
  });

  // Categorize discovered links
  const categoryUrls = [...caLinks].filter((u) => /\/ca\/\d+-/.test(u));
  const contentUrls = [...caLinks].filter((u) => /\/ca\/content\/\d+-/.test(u));

  // Sample first category to see product structure
  let sampleCategoryInfo: Record<string, unknown> = {};
  let sampleProductInfo: Record<string, unknown> = {};
  const sampleCatUrl = categoryUrls.find((u) => !u.endsWith('/1-home')) ?? categoryUrls[0];

  if (sampleCatUrl) {
    const catPage = await fetchHtml(sampleCatUrl);
    const $cat = cheerio.load(catPage.html);
    const productLinks = $cat('#product_list a.product_img_link, #product_list h3 a, .product_list a.product_img_link')
      .map((_, el) => $cat(el).attr('href'))
      .get()
      .filter(Boolean);

    const uniqueProdLinks = [...new Set(productLinks.map((h) => (h!.startsWith('http') ? h! : `${BASE_URL}${h}`)))];

    sampleCategoryInfo = {
      url: sampleCatUrl,
      status: catPage.status,
      title: $cat('title').text().trim(),
      productCountOnPage: uniqueProdLinks.length,
      sampleProducts: uniqueProdLinks.slice(0, 5),
      hasPagination: $cat('.pagination').length > 0,
    };

    if (uniqueProdLinks[0]) {
      const prodPage = await fetchHtml(uniqueProdLinks[0]);
      const $prod = cheerio.load(prodPage.html);
      const imgs = $prod('#image-block img, #thumbs_list img')
        .map((_, el) => $prod(el).attr('src'))
        .get();
      sampleProductInfo = {
        url: uniqueProdLinks[0],
        status: prodPage.status,
        title: $prod('h1').first().text().trim() || $prod('title').text().trim(),
        priceText: $prod('#our_price_display, .price').first().text().trim(),
        shortDesc: $prod('#short_description_content').text().trim().slice(0, 180),
        hasFullDesc: $prod('#idTab1, .rte').text().trim().length > 0,
        reference: $prod('#product_reference span').text().trim(),
        images: [...new Set(imgs)],
        langLinks: $prod('#languages_block_top a')
          .map((_, el) => ({ title: $prod(el).attr('title'), href: $prod(el).attr('href') }))
          .get(),
      };
    }
  }

  // Save fixtures for unit tests
  const fixturesDir = path.join(process.cwd(), 'tests', 'fixtures');
  await fs.mkdir(fixturesDir, { recursive: true });
  await fs.writeFile(path.join(fixturesDir, 'ca-home.html'), caHome.html, 'utf8');

  const report = {
    auditedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    cmsGenerator: generator,
    rendering: 'SSR (XHTML 1.1 / PrestaShop, no JS required for catalog)',
    caHome: { status: caHome.status, ms: caHome.ms, headers: caHome.headers, linksCount: caLinks.size },
    esHome: { status: esHome.status, ms: esHome.ms, headers: esHome.headers, linksCount: esLinks.size },
    hreflangs,
    categoryUrls,
    contentUrls,
    sampleCategoryInfo,
    sampleProductInfo,
  };

  const docsDir = path.join(process.cwd(), 'docs');
  await fs.mkdir(docsDir, { recursive: true });
  await fs.writeFile(
    path.join(docsDir, 'audit-source.json'),
    JSON.stringify(report, null, 2),
    'utf8'
  );

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
