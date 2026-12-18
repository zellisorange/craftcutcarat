const { getStore } = require('@netlify/blobs');

const SITE = 'https://craftcutcarat.com';

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const absUrl = u => {
  if (!u || /^data:/i.test(u)) return '';
  if (/^https?:\/\//i.test(u)) return u;
  return SITE + '/' + String(u).replace(/^\/+/, '');
};

exports.handler = async () => {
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

  const live = products.filter(p => p && p.id && p.name && !deleted.includes(p.id) && (p.dept === 'finished' || p.handmade));

  const cards = live.map(p => {
    const img = absUrl(p.img);
    return '<li><a href="/gem/' + encodeURIComponent(p.id) + '">' +
      (img ? '<img src="' + esc(img) + '" alt="' + esc(p.name) + '" loading="lazy">' : '') +
      '<span class="n">' + esc(p.name) + '</span>' +
      (p.sub ? '<span class="s">' + esc(p.sub) + '</span>' : '') +
      (p.price ? '<span class="p">' + esc(p.price) + '</span>' : '') +
      '</a></li>';
  }).join('\n');

  const html = '<!DOCTYPE html>\n<html lang="en"><head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    '<title>All Gemstones | Craft Cut Carat</title>\n' +
    '<meta name="description" content="Browse gemstones and finished jewelry from Craft Cut Carat in Cambridge, Ontario, Canada: sapphire, ruby, topaz and more.">\n' +
    '<link rel="canonical" href="' + SITE + '/gems">\n' +
    '<link rel="icon" type="image/png" sizes="32x32" href="/icons/icon-32.png?v=2">\n' +
    '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600&family=Inter:wght@300;400&display=swap" rel="stylesheet">\n' +
    '<style>body{margin:0;background:#0e0e12;color:#eee;font-family:Inter,sans-serif;font-weight:300}' +
    'main{max-width:1100px;margin:0 auto;padding:32px 20px}' +
    'h1{font-family:"Cormorant Garamond",serif;font-weight:600;font-size:2.4rem}' +
    'ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:18px}' +
    'li a{display:block;color:#eee;text-decoration:none;background:#17171d;border-radius:10px;overflow:hidden;padding-bottom:12px}' +
    'li img{width:100%;aspect-ratio:1/1;object-fit:cover;display:block}' +
    '.n,.s,.p{display:block;padding:6px 12px 0}.n{font-size:1.05rem}.s{opacity:.65;font-size:.85rem}.p{color:#c9a24b}' +
    'a.home{color:#c9a24b}</style>\n</head><body><main>\n' +
    '<a class="home" href="/">&larr; Craft Cut Carat</a>\n' +
    '<h1>All Gemstones</h1>\n' +
    '<p>Faceted gemstones and finished jewelry from Craft Cut Carat in Cambridge, Ontario, Canada.</p>\n' +
    '<ul>\n' + cards + '\n</ul>\n</main></body></html>';

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    body: html
  };
};
