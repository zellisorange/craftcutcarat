// netlify/functions/ship-orders.js
// Admin only. Lists paid orders and creates FlagShip shipping labels for them.
// POST { action: 'list' }  or  POST { action: 'label', id, confirmMismatch }
const { ordersStore } = require('./lib/orders');

const API = 'https://api.smartship.io';

// Keep these in step with flagship-rates.js
const INSURANCE_CAP = 25000;
const PACKAGE = { length: 6, width: 6, height: 4, baseWeightLb: 1, extraItemLb: 0.25 };
function shipFrom() {
  return {
    name: 'Craft Cut Carat',
    attn: 'Shipping',
    address: process.env.SHIP_FROM_ADDRESS || '',
    city: 'Cambridge',
    state: 'ON',
    country: 'CA',
    postal_code: process.env.SHIP_FROM_POSTAL || '',
    phone: process.env.SHIP_FROM_PHONE || '',
    is_commercial: true,
  };
}

const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(obj),
});

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method Not Allowed' });
  if (!process.env.REVIEW_ADMIN_TOKEN || (event.headers['x-admin-token'] || '') !== process.env.REVIEW_ADMIN_TOKEN) {
    return json(401, { error: 'Not authorized' });
  }

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'Bad request.' }); }

  const store = ordersStore();

  try {
    if (body.action === 'list') {
      const listing = await store.list({ prefix: 'order-' });
      const keys = (listing.blobs || []).map((b) => b.key).slice(0, 200);
      const orders = [];
      for (let i = 0; i < keys.length; i += 10) {
        const chunk = await Promise.all(keys.slice(i, i + 10).map((k) => store.get(k, { type: 'json' }).catch(() => null)));
        chunk.forEach((o) => { if (o) orders.push(o); });
      }
      orders.sort((a, b) => (b.created || 0) - (a.created || 0));
      return json(200, { orders });
    }

    if (body.action === 'manual') {
      const mkey = 'order-' + String(body.id || '');
      const mo = await store.get(mkey, { type: 'json' }).catch(() => null);
      if (!mo) return json(404, { error: 'Order not found.' });
      if (!mo.quote || !mo.quote.manual) return json(409, { error: 'This order is not a Canada Post order.' });
      const tracking = String(body.tracking || '').trim().slice(0, 60);
      if (!tracking) return json(400, { error: 'Enter the Canada Post tracking number first.' });
      mo.label = { manual: true, tracking_number: tracking, courier: 'Canada Post', created: Date.now() };
      await store.set(mkey, JSON.stringify(mo));
      return json(200, { ok: true, order: mo });
    }

    if (body.action === 'label') {
      const key = 'order-' + String(body.id || '');
      const order = await store.get(key, { type: 'json' }).catch(() => null);
      if (!order) return json(404, { error: 'Order not found.' });
      if (order.label) return json(200, { ok: true, order });
      if (order.quote && order.quote.manual) return json(409, { error: 'This is a Canada Post order. Ship it by hand and enter the tracking number.' });
      if (order.dropship) return json(409, { error: 'This order has AliExpress or Printful items. Ship it by hand.' });
      if (!order.quote || !order.quote.rate_id) return json(409, { error: 'No shipping choice was saved with this order. Book it by hand in FlagShip.' });
      if (order.mismatch && !body.confirmMismatch) {
        return json(409, { needsConfirm: true, error: 'The address typed at checkout differs from the postal code the customer was quoted for. Confirm to create the label anyway.' });
      }
      const token = process.env.FLAGSHIP_TOKEN;
      if (!token) return json(500, { error: 'FlagShip is not set up.' });
      const from = shipFrom();
      if (!from.address || !from.postal_code) return json(500, { error: 'Ship-from address is not set in Netlify.' });
      if (Number(order.quote.insured_value) > INSURANCE_CAP) return json(409, { error: 'Over the insurance limit. Book it by hand.' });

      const count = order.items.filter((i) => !i.care).reduce((s, i) => s + (i.qty || 1), 0) || 1;
      const weight = Math.max(1, Math.ceil(PACKAGE.baseWeightLb + PACKAGE.extraItemLb * Math.max(0, count - 1)));
      const a = order.address || {};
      const insVal = Math.round(Number(order.quote.insured_value) || 0);
      const payload = {
        from,
        to: {
          name: order.shipTo || order.name || 'Customer',
          attn: order.shipTo || order.name || 'Customer',
          address: a.line1 || '',
          suite: a.line2 || '',
          city: a.city || '',
          state: a.state || '',
          country: a.country || 'CA',
          postal_code: String(a.postal_code || '').toUpperCase(),
          phone: (order.phone || from.phone || '').replace(/[^0-9]/g, ''),
          is_commercial: false,
        },
        packages: {
          items: [{ width: PACKAGE.width, height: PACKAGE.height, length: PACKAGE.length, weight, description: 'Gemstones' }],
          units: 'imperial',
          type: 'package',
          content: 'goods',
        },
        payment: { payer: 'F' },
        options: Object.assign({ reference: String(order.id).slice(-10) }, insVal > 0 ? { insurance: { value: insVal, description: 'Gemstones' }, signature_required: true } : {}),
        service: { courier_name: order.quote.courier_name, courier_code: order.quote.courier_code },
      };

      const res = await fetch(API + '/ship/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Smartship-Token': token },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const detail = data && (data.message || data.error || data.errors);
        const friendly = res.status === 412 ? 'Your FlagShip account does not have enough funds. Add funds in FlagShip, then try again.'
          : res.status === 429 ? 'FlagShip says too many requests. Wait a few seconds and try again.'
          : res.status === 401 ? 'FlagShip did not accept the token.'
          : 'FlagShip could not create the label.';
        return json(502, { error: friendly, detail });
      }

      const c = (data && data.content) || data || {};
      const label = {
        shipment_id: c.shipment_id || c.id || null,
        tracking_number: c.tracking_number || null,
        price: c.price || null,
        labels: c.labels || null,
        courier: order.quote.courier_name,
        created: Date.now(),
        raw: JSON.stringify(data).slice(0, 3000),
      };
      order.label = label;
      await store.set(key, JSON.stringify(order));
      return json(200, { ok: true, order });
    }

    return json(400, { error: 'Unknown action.' });
  } catch (err) {
    return json(500, { error: err.message });
  }
};
