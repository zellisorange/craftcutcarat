const { getStore } = require('@netlify/blobs');

const SITE = 'https://craftcutcarat.com';

const xmlEsc = s => String(s == null ? '' : s)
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

  const items = products.map(p => {
    if (!p || !p.id || !p.name || deleted.includes(p.id) || !(p.dept === 'finished' || p.handmade)) return '';
    if (/ivory/i.test(String(p.name) + ' ' + String(p.sub || '') + ' ' + String(p.desc || ''))) return '';
    const image = absUrl(p.img);
    const price = parseFloat(String(p.sale || p.price || '').replace(/[^0-9.]/g, ''));
    if (!image || !(price > 0)) return '';

    const sub = p.sub ? ' - ' + p.sub : '';
    const handmade = !/aliexpress|drop\s*ship/i.test(String(p.sub || '') + ' ' + String(p.desc || ''));
    const desc = (p.desc && String(p.desc).trim()) ||
      (p.name + sub + (handmade ? '. Precision hand-cut in Cambridge, Ontario, Canada by Ellis St. Croix.' : '. Sold by Craft Cut Carat, Cambridge, Ontario, Canada.'));
    const inStock = p.status === 'instock';

    return '  <item>\n' +
      '    <g:id>' + xmlEsc(p.id) + '</g:id>\n' +
      '    <g:title>' + xmlEsc(String(p.name).slice(0, 150)) + '</g:title>\n' +
      '    <g:description>' + xmlEsc(desc.slice(0, 5000)) + '</g:description>\n' +
      '    <g:link>' + xmlEsc(SITE + '/gem/' + encodeURIComponent(p.id)) + '</g:link>\n' +
      '    <g:image_link>' + xmlEsc(image) + '</g:image_link>\n' +
      '    <g:price>' + price.toFixed(2) + ' CAD</g:price>\n' +
      '    <g:availability>' + (inStock ? 'in stock' : 'out of stock') + '</g:availability>\n' +
      '    <g:condition>new</g:condition>\n' +
      '    <g:brand>Craft Cut Carat</g:brand>\n' +
      '    <g:identifier_exists>no</g:identifier_exists>\n' +
      '  </item>';
  }).filter(Boolean).join('\n');

  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">\n<channel>\n' +
    '  <title>Craft Cut Carat</title>\n' +
    '  <link>' + SITE + '/</link>\n' +
    '  <description>Faceted gemstones from Craft Cut Carat, Cambridge, Ontario, Canada</description>\n' +
    items + '\n</channel>\n</rss>\n';

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=900' },
    body: xml
  };
};
