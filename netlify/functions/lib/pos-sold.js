// netlify/functions/lib/pos-sold.js
// When an online order is paid, marks the matching Craft Cut Carat pieces as SOLD:
// on the website listing (sold out) and in the POS list (with the sold date and price).
// Only one-of-a-kind pieces in the Finished section are touched; dropshipped items never are.
const { getStore } = require('@netlify/blobs');

function store(name) {
  return getStore({
    name: name,
    siteID: process.env.NETLIFY_SITE_ID,
    token: process.env.NETLIFY_ACCESS_TOKEN,
    consistency: 'strong'
  });
}
function readJson(text, fallback) {
  try { var v = JSON.parse(text); return v == null ? fallback : v; } catch (e) { return fallback; }
}
function parsePrice(v) {
  var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, ''));
  return isFinite(n) ? n : 0;
}

async function markPosItemsSold(ids, session) {
  var want = [];
  (Array.isArray(ids) ? ids : []).forEach(function (x) {
    x = String(x || '');
    if (x && want.indexOf(x) === -1) want.push(x);
  });
  if (!want.length) return { marked: [] };

  var web = store('galaxy-gems-products');
  var pos = store('ccc-pos-inventory');
  var products = readJson(await web.get('products.json', { type: 'text' }).catch(function () { return null; }), []);

  var marked = [];
  var webChanged = false;
  want.forEach(function (id) {
    var p = products.find(function (x) { return x.id === id; });
    if (!p || p.aliId || p.aliUrl || p.dept !== 'finished') return;
    marked.push(p);
    if (p.status !== 'soldout') { p.status = 'soldout'; webChanged = true; }
  });
  if (!marked.length) return { marked: [] };
  if (webChanged) await web.set('products.json', JSON.stringify(products));

  var records = readJson(await pos.get('items.json', { type: 'text' }).catch(function () { return null; }), []);
  var when = new Date(((session && session.created) || Math.floor(Date.now() / 1000)) * 1000).toISOString();
  var orderId = (session && session.id) || '';
  var posChanged = false;
  marked.forEach(function (p) {
    var rec = records.find(function (r) { return r.id === p.id; });
    if (!rec || (orderId && rec.soldOrder === orderId)) return;   // not in the POS yet, or this order was already recorded
    rec.posSold = true;
    rec.webStatus = 'soldout';
    rec.soldAt = when;
    rec.soldPrice = parsePrice(p.price);
    rec.soldOrder = orderId;
    rec.soldVia = 'online';
    posChanged = true;
  });
  if (posChanged) await pos.set('items.json', JSON.stringify(records));
  return { marked: marked.map(function (p) { return p.id; }) };
}

module.exports = { markPosItemsSold };
