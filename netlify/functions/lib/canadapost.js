// netlify/functions/lib/canadapost.js
// Canada Post live prices (Rating API). Quote only: this never books anything.
// Keys live ONLY in Netlify environment variables: CANADAPOST_API_KEY, CANADAPOST_API_SECRET, CANADAPOST_CUSTOMER_NUMBER.

const BASE = process.env.CANADAPOST_API_BASE || 'https://api.canadapost-postescanada.ca/prod/devportal-portaildesdeveloppeurs/rating/v1';
const TOKEN_URL = process.env.CANADAPOST_TOKEN_URL || 'https://api.canadapost-postescanada.ca/prod/devportal-portaildesdeveloppeurs/cpc-api-native-oauth-provider/oauth2/token';

let cached = { token: '', expires: 0 };

function configured() {
  return !!(process.env.CANADAPOST_API_KEY && process.env.CANADAPOST_API_SECRET);
}

async function timedFetch(url, opts, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 7000);
  try { return await fetch(url, Object.assign({}, opts, { signal: ctl.signal })); }
  finally { clearTimeout(t); }
}

async function getToken(force) {
  if (!force && cached.token && Date.now() < cached.expires) return cached.token;
  const form = new URLSearchParams();
  form.set('grant_type', 'client_credentials');
  form.set('scope', 'merchant');
  form.set('client_id', String(process.env.CANADAPOST_API_KEY).trim());
  form.set('client_secret', String(process.env.CANADAPOST_API_SECRET).trim());
  const res = await timedFetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error('Canada Post login failed (' + res.status + ')');
  const secs = Number(data.expires_in) > 120 ? Number(data.expires_in) : 3000;
  cached = { token: data.access_token, expires: Date.now() + (secs - 60) * 1000 };
  return cached.token;
}

function destinationFor(country, postal) {
  const p = String(postal || '').replace(/\s+/g, '').toUpperCase();
  if (country === 'CA') return { domestic: { postalCode: p } };
  if (country === 'US') return { unitedStates: { zipCode: p.replace(/\D/g, '').slice(0, 5) } };
  return { international: Object.assign({ countryCode: country }, p ? { postalCode: p } : {}) };
}

// Returns an array of { code, name, price, transit, delivery } sorted cheapest first.
async function getRates(opts) {
  if (!configured()) return [];
  const origin = String(opts.originPostal || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(origin)) throw new Error('Canada Post: ship-from postal code is not in the A1A1A1 format');

  const build = (quoteType) => {
    const b = {
      parcelCharacteristics: { weight: opts.weightKg },
      originPostalCode: origin,
      destination: destinationFor(opts.country, opts.postal),
      quoteType,
    };
    if (opts.dims) b.parcelCharacteristics.dimensions = opts.dims;
    if (process.env.CANADAPOST_CUSTOMER_NUMBER) b.customerNumber = String(process.env.CANADAPOST_CUSTOMER_NUMBER).replace(/\D/g, '').slice(0, 10);
    return b;
  };

  async function call(body, token) {
    return timedFetch(BASE + '/prices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
    });
  }

  let token = await getToken(false);
  let type = 'commercial';
  let res = await call(build(type), token);
  if (res.status === 401) { token = await getToken(true); res = await call(build(type), token); }
  if (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429) {
    // Not every account has commercial prices. Fall back to counter prices rather than showing nothing.
    type = 'counter';
    res = await call(build(type), token);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Canada Post prices failed (' + res.status + ')' + (data && data.message ? ': ' + String(data.message).slice(0, 120) : ''));

  const list = Array.isArray(data) ? data : (Array.isArray(data.priceQuotes) ? data.priceQuotes : []);
  const out = list.map(q => {
    const pd = q.priceDetails || {};
    // We order no extras, so price = base + fuel surcharge (and other adjustments) + tax. 'due' can include extras we did not order.
    const adj = (Array.isArray(pd.adjustments) ? pd.adjustments : []).reduce((s, a) => s + (Number(a && a.adjustmentCost) || 0), 0);
    const pct = ['gst', 'pst', 'hst'].reduce((s, k) => s + (Number(pd.taxes && pd.taxes[k] && pd.taxes[k].percent) || 0), 0);
    const baseNum = Number(pd.base);
    const calc = (isFinite(baseNum) && baseNum > 0 && pct > 0) ? (baseNum + adj) * (1 + pct / 100) : NaN;
    const due = isFinite(calc) ? calc : Number(pd.due != null ? pd.due : pd.base);
    const ss = q.serviceStandard || {};
    return {
      code: String(q.serviceCode || ''),
      name: String(q.serviceName || q.serviceCode || 'Canada Post'),
      price: Math.round(due * 100) / 100,
      transit: Number.isFinite(Number(ss.expectedTransitTime)) ? Number(ss.expectedTransitTime) : undefined,
      delivery: ss.expectedDeliveryDate || undefined,
      quoteType: type,
    };
  }).filter(r => r.code && isFinite(r.price) && r.price > 0);
  out.sort((a, b) => a.price - b.price);
  out.meta = { http: res.status, type, keys: Object.keys(data || {}).slice(0, 12), received: list.length, first: list[0] ? JSON.stringify(list[0].priceDetails || list[0]).slice(0, 900) : (list.length ? '' : JSON.stringify(data || {}).slice(0, 400)) };
  return out;
}

module.exports = { getRates, configured };
