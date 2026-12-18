const { getStore } = require('@netlify/blobs');

const SITE = 'https://craftcutcarat.com';

const xmlEsc = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

exports.handler = async () => {
  const today = new Date().toISOString().slice(0, 10);

  const pages = [
    { loc: SITE + '/', priority: '1.0' },
    { loc: SITE + '/custom-cuts', priority: '0.8' },
    { loc: SITE + '/process', priority: '0.7' },
    { loc: SITE + '/history', priority: '0.6' },
    { loc: SITE + '/gems', priority: '0.9' }
  ];

  let products = [];
  let deleted = [];
  try {
    const store = getStore({
      name: 'galaxy-gems-products',
      siteID: process.env.NETLIFY_SITE_ID,
      token: process.env.NETLIFY_ACCESS_TOKEN,
      consistency: 'strong'
    });
    try { const d = await store.get('products.json', { type: 'text' }); if (d) products = JSON.parse(d); } catch (e) {}
    try { const d = await store.get('deleted.json', { type: 'text' }); if (d) deleted = JSON.parse(d); } catch (e) {}
  } catch (e) {}

  const urls = pages.map(p =>
    '  <url><loc>' + xmlEsc(p.loc) + '</loc><lastmod>' + today + '</lastmod><priority>' + p.priority + '</priority></url>'
  );

  products.forEach(p => {
    if (!p || !p.id || deleted.includes(p.id) || !(p.dept === 'finished' || p.handmade)) return;
    urls.push('  <url><loc>' + xmlEsc(SITE + '/gem/' + encodeURIComponent(p.id)) + '</loc><lastmod>' + today + '</lastmod><priority>0.9</priority></url>');
  });

  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.join('\n') + '\n</urlset>\n';

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
    body: xml
  };
};
