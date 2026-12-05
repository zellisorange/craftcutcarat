const crypto = require('crypto');

function signRequest(params, secret) {
  const sorted = Object.keys(params).sort().map(k => `${k}${params[k]}`).join('');
  return crypto.createHmac('sha256', secret).update(sorted).digest('hex').toUpperCase();
}

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json'
  };

  try {
    const id = String((event.queryStringParameters || {}).id || '').trim();
    if (!/^\d{6,20}$/.test(id)) {
      return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Bad product id' }) };
    }

    const appKey    = process.env.ALIEXPRESS_APP_KEY;
    const appSecret = process.env.ALIEXPRESS_APP_SECRET;
    const token     = process.env.ALIEXPRESS_ACCESS_TOKEN;
    if (!appKey || !appSecret || !token) {
      return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: 'Missing AliExpress credentials' }) };
    }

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

    const res = await fetch(`https://api-sg.aliexpress.com/sync?${new URLSearchParams(params).toString()}`);
    const data = await res.json();
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, data }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: err.message }) };
  }
};
