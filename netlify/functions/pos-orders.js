// netlify/functions/pos-orders.js
// Admin only. Feeds the POS order screens (To ship / Awaiting shipment / Already shipped).
// POST { action:'list' } | { action:'setTracking', id, tracking } | { action:'markShipped', id } | { action:'unship', id }
// Creating a FlagShip label is still done by ship-orders.js (the POS calls it).
const { ordersStore } = require('./lib/orders');

const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(obj),
});

// First web address found inside a label record (FlagShip's label links), if any.
function findUrl(v, depth) {
  if (v == null || depth > 4) return '';
  if (typeof v === 'string') return /^https?:\/\//i.test(v) ? v : '';
  if (typeof v === 'object') {
    for (const k of Object.keys(v)) { const u = findUrl(v[k], depth + 1); if (u) return u; }
  }
  return '';
}

// To ship = paid, no label or tracking yet.  Awaiting shipment = label/tracking exists, not handed over yet.
// Already shipped = you marked it shipped.
function stageOf(o) {
  if (o.shippedAt) return 'shipped';
  if (o.label) return 'awaiting';
  return 'toship';
}

function view(o) {
  const q = o.quote || null;
  const l = o.label || null;
  return {
    id: o.id,
    created: o.created || 0,
    stage: stageOf(o),
    name: o.name || '',
    shipTo: o.shipTo || '',
    email: o.email || '',
    phone: o.phone || '',
    address: o.address || {},
    items: (o.items || []).map((i) => ({ name: i.name || '', qty: i.qty || 1, care: !!i.care })),
    total: o.total || 0,
    shippingPaid: o.shippingPaid || 0,
    currency: o.currency || 'CAD',
    dropship: !!o.dropship,
    mismatch: !!o.mismatch,
    quote: q ? { courier_name: q.courier_name || '', manual: !!q.manual, canShip: !!q.rate_id } : null,
    label: l ? { tracking_number: l.tracking_number || '', courier: l.courier || '', manual: !!l.manual, created: l.created || 0, url: findUrl(l.labels, 0) } : null,
    shippedAt: o.shippedAt || 0,
  };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Method Not Allowed' });
  if (!process.env.REVIEW_ADMIN_TOKEN || (event.headers['x-admin-token'] || '') !== process.env.REVIEW_ADMIN_TOKEN) {
    return json(401, { ok: false, error: 'Not authorized' });
  }
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'Bad request.' }); }

  const store = ordersStore();
  try {
    if (body.action === 'list') {
      const listing = await store.list({ prefix: 'order-' });
      const keys = (listing.blobs || []).map((b) => b.key).slice(0, 300);
      const orders = [];
      for (let i = 0; i < keys.length; i += 10) {
        const chunk = await Promise.all(keys.slice(i, i + 10).map((k) => store.get(k, { type: 'json' }).catch(() => null)));
        chunk.forEach((o) => { if (o) orders.push(o); });
      }
      orders.sort((a, b) => (b.created || 0) - (a.created || 0));
      return json(200, { ok: true, orders: orders.map(view) });
    }

    const key = 'order-' + String(body.id || '');
    const order = body.id ? await store.get(key, { type: 'json' }).catch(() => null) : null;
    if (!order) return json(404, { ok: false, error: 'Order not found.' });

    if (body.action === 'setTracking') {
      if (order.label) return json(409, { ok: false, error: 'This order already has a label or tracking number.' });
      const tracking = String(body.tracking || '').trim().slice(0, 60);
      if (!tracking) return json(400, { ok: false, error: 'Enter the tracking number first.' });
      const courier = (order.quote && order.quote.courier_name) || 'Shipped by hand';
      order.label = { manual: true, tracking_number: tracking, courier: courier, created: Date.now() };
      await store.set(key, JSON.stringify(order));
      return json(200, { ok: true, order: view(order) });
    }

    if (body.action === 'markShipped') {
      if (!order.label) return json(409, { ok: false, error: 'Create the label or enter the tracking number first.' });
      if (!order.shippedAt) { order.shippedAt = Date.now(); await store.set(key, JSON.stringify(order)); }
      return json(200, { ok: true, order: view(order) });
    }

    if (body.action === 'unship') {
      if (order.shippedAt) { order.shippedAt = 0; await store.set(key, JSON.stringify(order)); }
      return json(200, { ok: true, order: view(order) });
    }

    return json(400, { ok: false, error: 'Unknown action.' });
  } catch (err) {
    return json(500, { ok: false, error: err.message });
  }
};
