// netlify/functions/flagship-rates.js
// Asks FlagShip for real, insured shipping quotes. Quote only: this never creates a shipment or a charge.
// The FlagShip token lives ONLY in the Netlify environment variable FLAGSHIP_TOKEN.

const API = 'https://api.smartship.io';
const cp = require('./lib/canadapost');

// ---------- SETTINGS (edit here) ----------
const SHIP_FROM = {
  name: 'Craft Cut Carat',
  attn: 'Shipping',
  address: process.env.SHIP_FROM_ADDRESS || 'FILL_ME',
  city: 'Cambridge',
  state: 'ON',
  country: 'CA',
  postal_code: process.env.SHIP_FROM_POSTAL || 'FILL_ME',
  phone: process.env.SHIP_FROM_PHONE || 'FILL_ME',
  is_commercial: true,
};
const INSURANCE_CAP = 25000;   // FlagShip covers gemstones up to this amount per shipment (CAD, to be confirmed)
const HANDLING_FEE = 0;        // extra dollars added to every quote (packaging, etc.)
const PACKAGE = { length: 6, width: 6, height: 4, baseWeightLb: 1, extraItemLb: 0.25 };
const ALLOWED_COUNTRIES = ['CA', 'US', 'GB', 'AU'];
// ------------------------------------------

const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(obj),
});

// Canadian province from the first letter of the postal code
const CA_PROVINCE = { A: 'NL', B: 'NS', C: 'PE', E: 'NB', G: 'QC', H: 'QC', J: 'QC', K: 'ON', L: 'ON', M: 'ON', N: 'ON', P: 'ON', R: 'MB', S: 'SK', T: 'AB', V: 'BC', X: 'NT', Y: 'YT' };
function provinceFromPostal(postal, country) {
  if (country !== 'CA') return '';
  return CA_PROVINCE[String(postal || '').charAt(0).toUpperCase()] || '';
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method Not Allowed' });

  const token = process.env.FLAGSHIP_TOKEN;
  if (!token) return json(500, { error: 'Shipping quotes are not set up yet.' });
  if (SHIP_FROM.postal_code === 'FILL_ME' || SHIP_FROM.address === 'FILL_ME') {
    return json(500, { error: 'Ship-from address has not been filled in yet.' });
  }

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'Bad request.' }); }

  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) return json(400, { error: 'Your cart is empty.' });

  const country = String(body.country || 'CA').toUpperCase();
  if (!ALLOWED_COUNTRIES.includes(country)) {
    return json(400, { error: 'Sorry, we do not ship to that country yet.' });
  }
  const postal = String(body.postal_code || '').replace(/\s+/g, '').toUpperCase();
  if (postal.length < 3 || postal.length > 10) {
    return json(400, { error: 'Please enter a valid postal code.' });
  }

  const goodsTotal = items.reduce((s, i) => s + (Number(i.sale || i.price) || 0) * (Number(i.quantity) || 1), 0);
  const itemCount = items.reduce((s, i) => s + (Number(i.quantity) || 1), 0);

  if (goodsTotal > INSURANCE_CAP) {
    return json(200, {
      overCap: true,
      rates: [],
      message: 'Orders over $' + INSURANCE_CAP.toLocaleString('en-CA') + ' need a custom insured quote. Please contact us and we will arrange it.',
    });
  }

  // Orders of $100 or less may ship uninsured if the customer chooses. Bigger orders are always insured.
  const INSURE_OPTIONAL_MAX = 100;
  const insure = !(goodsTotal <= INSURE_OPTIONAL_MAX && body.insure === false);

  const weight = Math.max(1, Math.ceil(PACKAGE.baseWeightLb + PACKAGE.extraItemLb * Math.max(0, itemCount - 1)));

  const payload = {
    from: SHIP_FROM,
    to: {
      name: 'Customer',
      attn: 'Customer',
      address: String(body.address || 'To be confirmed at checkout'),
      city: String(body.city || ''),
      state: String(body.state || provinceFromPostal(postal, country)),
      country,
      postal_code: postal,
      is_commercial: false,
    },
    packages: {
      items: [{ width: PACKAGE.width, height: PACKAGE.height, length: PACKAGE.length, weight, description: 'Gemstones' }],
      units: 'imperial',
      type: 'package',
      content: 'goods',
    },
    payment: { payer: 'F' },
    options: insure ? { insurance: { value: Math.max(101, Math.round(goodsTotal)), description: 'Gemstones' } } : undefined,
  };

  try {
    const res = await fetch(API + '/ship/rates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Smartship-Token': token },
      body: JSON.stringify(payload),
    });

    if (res.status === 429) return json(429, { error: 'Too many quote requests. Please try again in a moment.' });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      // Pass FlagShip's own message through so problems are easy to diagnose.
      return json(res.status === 401 ? 500 : 502, {
        error: 'Could not get shipping rates.',
        detail: data && (data.message || data.error || data.errors) || undefined,
      });
    }

    const list = Array.isArray(data.content) ? data.content : [];
    const rates = list
      .filter(r => r && r.price && r.service)
      .map(r => {
        const total = Number(r.price.total);
        return {
          id: String(r.service.courier_name || '') + '|' + String(r.service.courier_code || ''),
          courier_name: r.service.courier_name,
          courier_code: r.service.courier_code,
          service: r.service.courier_desc,
          transit_time: r.service.transit_time,
          estimated_delivery_date: r.service.estimated_delivery_date,
          insurance_charge: Number(r.price.charges && r.price.charges.insurance) || 0,
          price: Math.round((total + HANDLING_FEE) * 100) / 100,
        };
      })
      .filter(r => isFinite(r.price) && r.price > 0)
      .sort((a, b) => a.price - b.price);

    // Canada Post LIVE prices (orders of $100 or less). If anything goes wrong here, FlagShip options still show.
    let cpInfo = { used: false };
    if (goodsTotal <= INSURE_OPTIONAL_MAX && cp.configured()) {
      try {
        const lbs = PACKAGE.baseWeightLb + PACKAGE.extraItemLb * Math.max(0, itemCount - 1);
        const cm = (inch) => Math.ceil(inch * 2.54 * 10) / 10;
        const cpRates = await cp.getRates({
          originPostal: SHIP_FROM.postal_code,
          country,
          postal,
          weightKg: Math.round(lbs * 0.45359237 * 1000) / 1000,
          dims: { length: cm(PACKAGE.length), width: cm(PACKAGE.width), height: cm(PACKAGE.height) },
        });
        const note = (country === 'CA' || country === 'US') ? ' (tracked, $100 coverage included)' : ' (tracked)';
        cpRates.slice(0, 3).forEach(c => {
          const nm = /^canada post/i.test(c.name) ? c.name : 'Canada Post ' + c.name;
          rates.push({ id: 'Canada Post|' + c.code, courier_name: 'Canada Post', courier_code: c.code, service: nm + note, transit_time: c.transit, estimated_delivery_date: c.delivery, insurance_charge: 0, price: Math.round((c.price + HANDLING_FEE) * 100) / 100, manual: true, canadapost: true });
        });
        cpInfo = { used: cpRates.length > 0, count: cpRates.length, quoteType: cpRates[0] && cpRates[0].quoteType, meta: cpRates.meta };
        rates.sort((a, b) => a.price - b.price);
      } catch (e) {
        cpInfo = { used: false, error: String((e && e.message) || e).slice(0, 160) };
      }
    }
    // Canada Post Xpresspost: shipped by hand, price set in Netlify. Only for orders of $100 or less.
    const cpKey = country === 'CA' ? 'CANADA_POST_PRICE_CA' : (country === 'US' ? 'CANADA_POST_PRICE_US' : 'CANADA_POST_PRICE_INTL');
    const cpPrice = Math.round(Number(process.env[cpKey]) * 100) / 100;
    if (goodsTotal <= INSURE_OPTIONAL_MAX && isFinite(cpPrice) && cpPrice > 0 && !rates.some(r => r.canadapost)) {
      rates.push({ id: 'Canada Post|Xpresspost', courier_name: 'Canada Post', courier_code: 'Xpresspost', service: 'Canada Post Xpresspost (tracked, up to $100 coverage included)', insurance_charge: 0, price: cpPrice, manual: true });
      rates.sort((a, b) => a.price - b.price);
    }
    if (!rates.length) return json(200, { rates: [], message: 'No shipping options were found for that address.' });
    const couriers = {};
    list.forEach(r => { const n = r && r.service && r.service.courier_name; if (n) couriers[n] = (couriers[n] || 0) + 1; });
    const extra = {};
    Object.keys(data).forEach(k => { if (k !== 'content') extra[k] = data[k]; });
    return json(200, { rates, insuredValue: insure ? payload.options.insurance.value : 0, insured: insure, partial: res.status === 206, status: res.status, couriers, extra, cp: cpInfo });
  } catch (err) {
    return json(502, { error: 'Shipping quotes are temporarily unavailable.' });
  }
};
