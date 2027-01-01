// netlify/functions/pos-inventory.js
// Master inventory for the Craft Cut Carat POS (admin only).
//   GET  -> syncs from the online store's products, then returns every item with its POS code.
//   POST -> { action:'update', id, patch:{category, themes, cost, cutDate, settingDate, notes} }
// POS-only details (category, themes, cost, dates, notes, sold) are saved in its own Blobs store
// (ccc-pos-inventory). The website's product list is written ONLY when you add an item here
// (action 'create'), edit its name/price/description/photo/subtitle, or mark it sold/in stock (action 'setSold').
//   POST -> { action:'create', fields:{...} } | { action:'update', id, patch, known } | { action:'setSold', id, sold }
const { getStore } = require('@netlify/blobs');

const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' };

const CATEGORIES = ['Jewellery', 'Cut gemstones', 'Rough stones', 'Supplies', 'Other'];
const THEMES = ['Halloween', 'Christmas', 'New Year', "Valentine's Day", 'Engagement', 'Wedding', 'Birthday', 'Religious'];
const CATEGORY_BY_DEPT = {
  finished: 'Cut gemstones',
  rough: 'Rough stones',
  supplies: 'Supplies',
  jewelry: 'Jewellery',
  jewellery: 'Jewellery'
};

function webStore() {
  return getStore({
    name: 'galaxy-gems-products',
    siteID: process.env.NETLIFY_SITE_ID,
    token: process.env.NETLIFY_ACCESS_TOKEN,
    consistency: 'strong'
  });
}
function posStore() {
  return getStore({
    name: 'ccc-pos-inventory',
    siteID: process.env.NETLIFY_SITE_ID,
    token: process.env.NETLIFY_ACCESS_TOKEN,
    consistency: 'strong'
  });
}

function readJson(text, fallback) {
  try { return text ? JSON.parse(text) : fallback; } catch (e) { return fallback; }
}
function parsePrice(p) {
  var n = Number(String(p == null ? '' : p).replace(/[^0-9.]/g, ''));
  return isFinite(n) ? n : 0;
}
function nextCodeNumber(records) {
  var max = 0;
  records.forEach(function (r) {
    var m = /^CCC-(\d+)$/.exec(r.code || '');
    if (m) max = Math.max(max, Number(m[1]));
  });
  return max + 1;
}
function codeNumber(c) {
  var n = parseInt(String(c || '').replace(/\D/g, ''), 10);
  return isNaN(n) ? 0 : n;
}
function makeCode(n) { return 'CCC-' + String(n).padStart(4, '0'); }

// Jewellery that was listed in the gems department is filed under Jewellery on import.
const JEWELLERY_WORDS = /\b(earrings?|pendants?|necklaces?|bracelets?|bangles?|rings?|brooch(es)?|cufflinks?|dangles?|studs?|charms?|anklets?|chains?)\b/i;
function guessCategory(w) {
  if ((w.dept === 'finished' || !w.dept) && JEWELLERY_WORDS.test(w.name || '')) return 'Jewellery';
  return CATEGORY_BY_DEPT[w.dept] || 'Other';
}

function resp(code, obj) { return { statusCode: code, headers: HEADERS, body: JSON.stringify(obj) }; }
function priceText(n) { return '$' + Number(n).toFixed(2); }
function defaultIcon(category) { return category === 'Jewellery' ? '\u2728' : '\uD83D\uDC8E'; }

// Reads a photo sent as a data URL (the same way the website admin sends it).
function parseImage(dataUrl) {
  var m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  var buffer = Buffer.from(m[2], 'base64');
  if (!buffer.length || buffer.length > 4.5 * 1024 * 1024) return null;
  return { mime: m[1], buffer: buffer, ext: m[1].split('/')[1] };
}
async function saveImage(web, id, img) {
  var key = 'images/' + id + '.' + img.ext;
  await web.set(key, img.buffer, { metadata: { contentType: img.mime } });
  return '/.netlify/functions/get-asset?key=' + encodeURIComponent(key);
}

// POS-only fields shared by create and update. Returns an error text, or '' when fine.
function applyPosFields(rec, f) {
  if (f.category !== undefined) {
    if (CATEGORIES.indexOf(f.category) === -1) return 'Bad category';
    rec.category = f.category;
  }
  if (f.themes !== undefined) {
    if (!Array.isArray(f.themes)) return 'Bad themes';
    rec.themes = f.themes.filter(function (t, i, a) { return THEMES.indexOf(t) !== -1 && a.indexOf(t) === i; });
  }
  if (f.cost !== undefined) rec.cost = f.cost === null || f.cost === '' ? null : parsePrice(f.cost);
  ['cutDate', 'settingDate'].forEach(function (k) {
    if (f[k] !== undefined) rec[k] = String(f[k]).slice(0, 10);
  });
  if (f.notes !== undefined) rec.notes = String(f.notes).slice(0, 2000);
  return '';
}

// Adds a brand-new item: writes it to the website (Finished section), then gives it the next CCC code.
async function createItem(pos, records, body) {
  var f = body.fields || {};
  var name = String(f.name || '').trim().slice(0, 200);
  if (!name) return resp(400, { ok: false, error: 'Please enter a name.' });
  var priceNum = Number(f.price);
  if (f.price === '' || f.price == null || !isFinite(priceNum) || priceNum < 0) {
    return resp(400, { ok: false, error: 'Please enter a price.' });
  }
  var category = f.category === undefined ? 'Cut gemstones' : f.category;
  if (CATEGORIES.indexOf(category) === -1) return resp(400, { ok: false, error: 'Bad category' });

  var web = webStore();
  var products = readJson(await web.get('products.json', { type: 'text' }).catch(function () { return null; }), []);
  var deleted = readJson(await web.get('deleted.json', { type: 'text' }).catch(function () { return null; }), []);
  if (deleted.indexOf('finished::' + name) !== -1) {
    return resp(409, { ok: false, error: 'An item called "' + name + '" was deleted from the website before. Please use a slightly different name.' });
  }

  var id = (f.canadaOnly ? 'CAONL_' : 'ccc_') + Date.now();
  while (products.some(function (x) { return x.id === id; })) id += '1';

  var img = '';
  if (f.imageData) {
    var parsed = parseImage(f.imageData);
    if (!parsed) return resp(400, { ok: false, error: 'That photo could not be read. Try a JPG or PNG under 4 MB.' });
    img = await saveImage(web, id, parsed);
  }

  var product = {
    id: id, dept: 'finished', icon: defaultIcon(category), name: name,
    sub: String(f.sub || '').trim().slice(0, 120), desc: String(f.desc || '').slice(0, 5000),
    price: priceText(priceNum), sale: '', etsy: '', status: 'instock',
    img: img, imgs: [], video: '', custom: true
  };
  products.push(product);
  await web.set('products.json', JSON.stringify(products));

  var synced = syncRecords(records, products, deleted);
  var rec = synced.records.find(function (r) { return r.id === id; });
  if (!rec) return resp(500, { ok: false, error: 'Could not add the item.' });
  var bad = applyPosFields(rec, { category: category, themes: f.themes, cost: f.cost, cutDate: f.cutDate, settingDate: f.settingDate, notes: f.notes });
  if (bad) return resp(400, { ok: false, error: bad });
  await pos.set('items.json', JSON.stringify(synced.records));
  return resp(200, { ok: true, item: publicItem(rec) });
}

// Pushes name / price / description / subtitle / photo changes to the website listing.
// 'known' holds the values the POS screen loaded, so a change made on the website in the meantime is never overwritten silently.
async function applyWebPatch(rec, wp, known) {
  var web = webStore();
  var products = readJson(await web.get('products.json', { type: 'text' }).catch(function () { return null; }), []);
  var idx = products.findIndex(function (x) { return x.id === rec.id; });
  if (idx < 0) return { ok: false, response: resp(404, { ok: false, error: 'This item is no longer on the website.' }) };
  var cur = products[idx];
  var k = known || {};

  var changedOnSite = [];
  if (wp.name !== undefined && k.name !== undefined && String(cur.name || '') !== String(k.name)) changedOnSite.push('name');
  if (wp.price !== undefined && k.price !== undefined && parsePrice(cur.price) !== Number(k.price)) changedOnSite.push('price');
  if (wp.desc !== undefined && k.desc !== undefined && String(cur.desc || '') !== String(k.desc)) changedOnSite.push('description');
  if (wp.sub !== undefined && k.sub !== undefined && String(cur.sub || '') !== String(k.sub)) changedOnSite.push('subtitle');
  if (changedOnSite.length) {
    return { ok: false, response: resp(409, { ok: false, conflict: true, error: 'The website listing\'s ' + changedOnSite.join(', ') + ' changed since you opened this. Reload the POS page to see the latest, then try again.' }) };
  }

  if (wp.name !== undefined) {
    var nm = String(wp.name).trim().slice(0, 200);
    if (!nm) return { ok: false, response: resp(400, { ok: false, error: 'The name cannot be empty.' }) };
    cur.name = nm;
  }
  if (wp.price !== undefined) {
    var pn = Number(wp.price);
    if (wp.price === '' || !isFinite(pn) || pn < 0) return { ok: false, response: resp(400, { ok: false, error: 'Please enter a valid price.' }) };
    cur.price = priceText(pn);
  }
  if (wp.desc !== undefined) cur.desc = String(wp.desc).slice(0, 5000);
  if (wp.sub !== undefined) cur.sub = String(wp.sub).trim().slice(0, 120);
  if (wp.imageData) {
    var parsed = parseImage(wp.imageData);
    if (!parsed) return { ok: false, response: resp(400, { ok: false, error: 'That photo could not be read. Try a JPG or PNG under 4 MB.' }) };
    cur.img = await saveImage(web, cur.id, parsed);
  }
  products[idx] = cur;
  await web.set('products.json', JSON.stringify(products));

  rec.name = cur.name; rec.price = parsePrice(cur.price); rec.img = cur.img || '';
  rec.desc = cur.desc || ''; rec.sub = cur.sub || '';
  return { ok: true };
}

// Deletes an item you added: removes it from the website. The POS keeps its record (and its CCC code,
// so the code is never reused); it is hidden from the list unless it was sold.
async function deleteItem(pos, records, body) {
  var rec = records.find(function (r) { return r.id === body.id; });
  if (!rec) return resp(404, { ok: false, error: 'Item not found' });
  var web = webStore();
  var products = readJson(await web.get('products.json', { type: 'text' }).catch(function () { return null; }), []);
  var idx = products.findIndex(function (x) { return x.id === rec.id; });
  if (idx >= 0) {
    if (!products[idx].custom || isDropship(products[idx])) {
      return resp(400, { ok: false, error: 'This item was not added through the store admin or the POS, so it can only be deleted in the website admin.' });
    }
    products.splice(idx, 1);
    await web.set('products.json', JSON.stringify(products));
  }
  rec.removedFromStore = true;
  if (body.forget) rec.purged = true;
  await pos.set('items.json', JSON.stringify(records));
  return resp(200, { ok: true, id: rec.id, hidden: !!body.forget || statusOf(rec) !== 'sold' });
}

// Marks an item sold (or back in stock) on the website listing and in the POS.
async function setSold(pos, records, body) {
  var rec = records.find(function (r) { return r.id === body.id; });
  if (!rec) return resp(404, { ok: false, error: 'Item not found' });
  var sold = !!body.sold;
  var web = webStore();
  var products = readJson(await web.get('products.json', { type: 'text' }).catch(function () { return null; }), []);
  var idx = products.findIndex(function (x) { return x.id === rec.id; });
  if (idx >= 0) {
    products[idx].status = sold ? 'soldout' : 'instock';
    await web.set('products.json', JSON.stringify(products));
  }
  rec.posSold = sold;
  rec.webStatus = sold ? 'soldout' : 'instock';
  rec.soldAt = sold ? new Date().toISOString() : '';
  rec.soldPrice = sold ? (body.soldPrice === undefined || body.soldPrice === '' || body.soldPrice === null ? rec.price : parsePrice(body.soldPrice)) : null;
  rec.soldMethod = sold ? String(body.method || '').slice(0, 20) : '';
  rec.soldVia = sold ? 'store' : '';
  rec.soldOrder = '';
  await pos.set('items.json', JSON.stringify(records));
  return resp(200, { ok: true, item: publicItem(rec) });
}

// Copies the online store's products into the POS list. Returns { records, changed }.
// Dropshipped products that carry no AliExpress id can be listed here by product id.
// They stay out of the POS, and the next sync removes them from the list.
var NOT_MINE_IDS = [
  'ccc_1795831790528' // Citrine Tower Point Wand (dropshipped)
];

function isDropship(w) {
  return !!(w && (w.aliId || w.aliUrl || NOT_MINE_IDS.indexOf(w.id) !== -1));
}

function syncRecords(records, webProducts, deletedList) {
  var changed = false;
  // Dropshipped (AliExpress) products have their own stock system. Keep them out of the POS.
  // One-time cleanup: drop any that were saved earlier, then renumber yours from CCC-0001.
  var dropIds = new Set();
  webProducts.forEach(function (w) { if (isDropship(w)) dropIds.add(w.id); });
  var beforeCount = records.length;
  records = records.filter(function (r) { return !dropIds.has(r.id); });
  if (records.length !== beforeCount) {
    records.sort(function (a, b) { return codeNumber(a.code) - codeNumber(b.code); });
    records.forEach(function (r, i) { r.code = makeCode(i + 1); });
    changed = true;
  }
  var deleted = new Set(deletedList || []);
  var liveIds = new Set();
  var byId = {};
  records.forEach(function (r) { byId[r.id] = r; });
  var next = nextCodeNumber(records);

  webProducts.forEach(function (w) {
    if (!w || !w.id) return;
    if (isDropship(w)) return;
    if (deleted.has((w.dept || '') + '::' + (w.name || ''))) return;
    liveIds.add(w.id);

    var rec = byId[w.id];
    var fresh = {
      name: w.name || '',
      price: parsePrice(w.price),
      img: w.img || '',
      imgsKey: (Array.isArray(w.imgs) ? w.imgs.filter(Boolean) : []).join('|'),
      dept: w.dept || '',
      desc: w.desc || '',
      sub: w.sub || '',
      webStatus: w.status || 'instock'
    };
    if (!rec) {
      rec = Object.assign({
        id: w.id,
        code: makeCode(next++),
        source: 'web',
        category: guessCategory(w),
        themes: [],
        cost: null,
        cutDate: '',
        settingDate: '',
        notes: '',
        posSold: false,
        createdAt: new Date().toISOString()
      }, fresh);
      records.push(rec);
      byId[w.id] = rec;
      changed = true;
    } else {
      Object.keys(fresh).forEach(function (k) {
        if (rec[k] !== fresh[k]) { rec[k] = fresh[k]; changed = true; }
      });
      if (rec.removedFromStore) { rec.removedFromStore = false; changed = true; }
    }
  });

  // Products that disappeared from the online store are kept on file but flagged.
  records.forEach(function (r) {
    if (r.source === 'web' && !liveIds.has(r.id) && !r.removedFromStore) {
      r.removedFromStore = true;
      changed = true;
    }
  });
  return { records: records, changed: changed };
}

function statusOf(r) {
  if (r.posSold || r.webStatus === 'soldout') return 'sold';
  return 'in_stock';
}
function publicItem(r) {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    category: r.category,
    price: r.price,
    status: statusOf(r),
    themes: r.themes || [],
    img: r.img || '',
    imgs: r.imgsKey ? r.imgsKey.split('|') : [],
    dept: r.dept || '',
    source: r.source,
    cost: r.cost,
    cutDate: r.cutDate || '',
    settingDate: r.settingDate || '',
    notes: r.notes || '',
    desc: r.desc || '',
    sub: r.sub || '',
    soldAt: r.soldAt || '',
    soldPrice: r.soldPrice == null ? null : r.soldPrice,
    soldMethod: r.soldMethod || '',
    soldVia: r.soldVia || ''
  };
}

exports.handler = async (event) => {
  if (!process.env.REVIEW_ADMIN_TOKEN || (event.headers['x-admin-token'] || '') !== process.env.REVIEW_ADMIN_TOKEN) {
    return { statusCode: 401, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Not authorized' }) };
  }

  try {
    var pos = posStore();
    var records = readJson(await pos.get('items.json', { type: 'text' }).catch(function () { return null; }), []);

    if (event.httpMethod === 'GET') {
      var web = webStore();
      var webProducts = readJson(await web.get('products.json', { type: 'text' }).catch(function () { return null; }), []);
      var deletedList = readJson(await web.get('deleted.json', { type: 'text' }).catch(function () { return null; }), []);
      var synced = syncRecords(records, webProducts, deletedList);
      if (synced.changed) await pos.set('items.json', JSON.stringify(synced.records));
      var visible = synced.records.filter(function (r) { return !r.purged && !(r.removedFromStore && statusOf(r) !== 'sold'); });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, items: visible.map(publicItem) }) };
    }

    if (event.httpMethod === 'POST') {
      var body = readJson(event.body, {});
      if (body.action === 'create') return await createItem(pos, records, body);
      if (body.action === 'setSold' && body.id) return await setSold(pos, records, body);
      if (body.action === 'delete' && body.id) return await deleteItem(pos, records, body);
      if (body.action !== 'update' || !body.id) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Unknown action' }) };
      }
      var rec = records.find(function (r) { return r.id === body.id; });
      if (!rec) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Item not found' }) };

      var patch = body.patch || {};
      var wp = {};
      ['name', 'price', 'desc', 'sub', 'imageData'].forEach(function (k) { if (patch[k] !== undefined) wp[k] = patch[k]; });
      if (Object.keys(wp).length) {
        var wr = await applyWebPatch(rec, wp, body.known);
        if (!wr.ok) return wr.response;
      }
      if (patch.category !== undefined) {
        if (CATEGORIES.indexOf(patch.category) === -1) {
          return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Bad category' }) };
        }
        rec.category = patch.category;
      }
      if (patch.themes !== undefined) {
        if (!Array.isArray(patch.themes)) {
          return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Bad themes' }) };
        }
        rec.themes = patch.themes.filter(function (t, i, a) { return THEMES.indexOf(t) !== -1 && a.indexOf(t) === i; });
      }
      if (patch.cost !== undefined) rec.cost = patch.cost === null || patch.cost === '' ? null : parsePrice(patch.cost);
      ['cutDate', 'settingDate'].forEach(function (k) {
        if (patch[k] !== undefined) rec[k] = String(patch[k]).slice(0, 10);
      });
      if (patch.notes !== undefined) rec.notes = String(patch.notes).slice(0, 2000);

      await pos.set('items.json', JSON.stringify(records));
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, item: publicItem(rec) }) };
    }

    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Method Not Allowed' }) };
  } catch (err) {
    console.error('pos-inventory error:', err);
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Server error' }) };
  }
};
