const { getStore } = require('@netlify/blobs');

const SITE = 'https://craftcutcarat.com';

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const absUrl = u => {
  if (!u || /^data:/i.test(u)) return SITE + '/icons/icon-512.png';
  if (/^https?:\/\//i.test(u)) return u;
  return SITE + '/' + String(u).replace(/^\/+/, '');
};

const notFound = () => ({
  statusCode: 404,
  headers: { 'Content-Type': 'text/html; charset=utf-8' },
  body: '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not found</title></head><body style="font-family:sans-serif;padding:40px"><h1>Gem not found</h1><p><a href="' + SITE + '/">Back to Craft Cut Carat</a></p></body></html>'
});

exports.handler = async (event) => {
  const qsId = event.queryStringParameters && event.queryStringParameters.id;
  let pathId = '';
  try { pathId = decodeURIComponent(String(event.path || '').split('/').filter(Boolean).pop() || ''); } catch (e) {}
  const id = (qsId && qsId !== ':id') ? qsId : (pathId !== 'gem-page' ? pathId : '');
  if (!id) return notFound();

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
  } catch (e) {
    return notFound();
  }

  const p = products.find(x => String(x.id) === String(id));
  if (!p || deleted.includes(p.id) || !(p.dept === 'finished' || p.handmade)) return notFound();

  const url = SITE + '/gem/' + encodeURIComponent(p.id);
  const name = p.name || 'Faceted gemstone';
  const sub = p.sub ? ' - ' + p.sub : '';
  const handmade = !/aliexpress|drop\s*ship/i.test(String(p.sub || '') + ' ' + String(p.desc || ''));
  const desc = (p.desc && String(p.desc).trim()) ||
    (name + sub + (handmade ? '. Precision hand-cut in Cambridge, Ontario, Canada by Ellis St. Croix.' : '. Sold by Craft Cut Carat, Cambridge, Ontario, Canada.'));
  const image = absUrl(p.img);
  const priceNum = parseFloat(String(p.sale || p.price || '').replace(/[^0-9.]/g, ''));
  const inStock = p.status === 'instock';

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: name,
    description: desc,
    image: [image],
    sku: String(p.id),
    brand: { '@type': 'Brand', name: 'Craft Cut Carat' }
  };
  if (priceNum > 0) {
    ld.offers = {
      '@type': 'Offer',
      url: url,
      priceCurrency: 'CAD',
      price: priceNum.toFixed(2),
      itemCondition: 'https://schema.org/NewCondition',
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@type': 'Organization', name: 'Craft Cut Carat' }
    };
  }
  const ldJson = JSON.stringify(ld).replace(/</g, '\\u003c');

  const buyLink = p.etsy
    ? '<a class="btn" href="' + esc(p.etsy) + '">Buy on Etsy</a>'
    : '<a class="btn" href="mailto:hello@craftcutcarat.com?subject=' + encodeURIComponent('Inquiry: ' + name) + '">Inquire about this stone</a>';

  const html = '<!DOCTYPE html>\n<html lang="en"><head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    '<title>' + esc(name) + ' | Craft Cut Carat</title>\n' +
    '<meta name="description" content="' + esc(desc.slice(0, 155)) + '">\n' +
    '<link rel="canonical" href="' + esc(url) + '">\n' +
    '<meta property="og:type" content="product">\n' +
    '<meta property="og:title" content="' + esc(name) + ' | Craft Cut Carat">\n' +
    '<meta property="og:description" content="' + esc(desc.slice(0, 155)) + '">\n' +
    '<meta property="og:url" content="' + esc(url) + '">\n' +
    '<meta property="og:image" content="' + esc(image) + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="icon" type="image/png" sizes="32x32" href="/icons/icon-32.png?v=2">\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600&family=Inter:wght@300;400&display=swap" rel="stylesheet">\n' +
    '<script type="application/ld+json">' + ldJson + '</script>\n' +
    '<style>body{margin:0;background:#0e0e12;color:#eee;font-family:Inter,sans-serif;font-weight:300}' +
    'main{max-width:900px;margin:0 auto;padding:32px 20px}' +
    'h1{font-family:"Cormorant Garamond",serif;font-weight:600;font-size:2.4rem;margin:.4em 0 .1em}' +
    '.sub{opacity:.7;margin:0 0 1.2em}img{max-width:100%;border-radius:10px}' +
    '.price{font-size:1.6rem;margin:.8em 0}.btn{display:inline-block;background:#c9a24b;color:#111;padding:12px 26px;border-radius:6px;text-decoration:none;font-weight:400}' +
    'a{color:#c9a24b}nav{margin-bottom:10px}</style>\n</head><body><main>\n' +
    '<nav><a href="/">Craft Cut Carat</a></nav>\n' +
    '<h1>' + esc(name) + '</h1>\n' +
    (p.sub ? '<p class="sub">' + esc(p.sub) + '</p>\n' : '') +
    '<img src="' + esc(image) + '" alt="' + esc(name) + '">\n' +
    (priceNum > 0 ? '<div class="price">$' + priceNum.toFixed(2) + ' CAD' + (inStock ? '' : ' (currently unavailable)') + '</div>\n' : '') +
    '<p>' + esc(desc) + '</p>\n' + buyLink +
    '\n<p style="margin-top:40px;opacity:.6">' + (handmade ? 'Hand-cut in Cambridge, Ontario, Canada by Ellis St. Croix. ' : 'Sold by Craft Cut Carat, Cambridge, Ontario, Canada. ') + '<a href="/">See all stones</a></p>\n' +
    '</main></body></html>';

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    body: html
  };
};
