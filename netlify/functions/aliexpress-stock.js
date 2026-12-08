const crypto = require('crypto');

function signRequest(params, secret) {
  const sorted = Object.keys(params).sort().map(k => `${k}${params[k]}`).join('');
  return crypto.createHmac('sha256', secret).update(sorted).digest('hex').toUpperCase();
}

const CACHE = {};
const TTL_MS = 5 * 60 * 1000;

async function checkOne(id, appKey, appSecret, token) {
  const hit = CACHE[id];
  if (hit && Date.now() - hit.t < TTL_MS) return hit.data;

  const params = {
    app_key: appKey,
    session: token,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
    format: 'json',
    v: '2.0',
    sign_method: 'sha256',
    method: 'aliexpress.ds.product.get',
    product_id: id,
    ship_to_country: 'CA',
    target_currency: 'CAD',
    target_language: 'EN'
  };
  params.sign = signRequest(params, appSecret);

  try {
    const res = await fetch(`https://api-sg.aliexpress.com/sync?${new URLSearchParams(params).toString()}`);
    const data = await res.json();
    const result = (data.aliexpress_ds_product_get_response || {}).result;
    if (!result) {
      return { status: 'unknown', note: (data.error_response || {}).msg || 'no result' };
    }

    const base = result.ae_item_base_info_dto || {};
    const offline = /offline|delete|down/i.test(String(base.product_status_type || ''));

    const rawSkus = (result.ae_item_sku_info_dtos || {}).ae_item_sku_info_d_t_o || [];
    const list = (Array.isArray(rawSkus) ? rawSkus : [rawSkus]).filter(s => s);
    if (!list.length && !offline) {
      return { status: 'unknown', note: 'no sku data' };
    }

    const skus = {};
    let total = 0;
    list.forEach(s => {
      const n = Number(s.sku_available_stock) || 0;
      skus[s.sku_attr || s.sku_id || 'default'] = n;
      total += n;
    });

    const out = { status: (offline || total <= 0) ? 'out' : 'in', skus };
    CACHE[id] = { t: Date.now(), data: out };
    return out;
  } catch (err) {
    return { status: 'unknown', note: err.message };
  }
}

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache'
  };

  try {
    const raw = String((event.queryStringParameters || {}).ids || '');
    const ids = Array.from(new Set(raw.split(',').map(s => s.trim()).filter(s => /^\d{6,20}$/.test(s)))).slice(0, 40);
    if (!ids.length) {
      return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'No valid ids' }) };
    }

    const appKey = process.env.ALIEXPRESS_APP_KEY;
    const appSecret = process.env.ALIEXPRESS_APP_SECRET;
    const token = process.env.ALIEXPRESS_ACCESS_TOKEN;
    if (!appKey || !appSecret || !token) {
      return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: 'Missing AliExpress credentials' }) };
    }

    const results = {};
    for (let i = 0; i < ids.length; i += 5) {
      const batch = ids.slice(i, i + 5);
      const done = await Promise.all(batch.map(id => checkOne(id, appKey, appSecret, token)));
      batch.forEach((id, j) => { results[id] = done[j]; });
    }

    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, checkedAt: Date.now(), results }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: err.message }) };
  }
};
