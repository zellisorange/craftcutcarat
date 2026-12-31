// netlify/functions/lib/orders.js
// Saves one record per paid order so it can be found in the dashboard's Shipping Labels section.
const { getStore } = require('@netlify/blobs');
const { sendMail, esc } = require('./notify');

function ordersStore() {
  return getStore({
    name: 'ccc-orders',
    siteID: process.env.NETLIFY_SITE_ID,
    token: process.env.NETLIFY_ACCESS_TOKEN,
    consistency: 'strong',
  });
}

function safeJson(s, fallback) {
  try { return JSON.parse(s); } catch (e) { return fallback; }
}
const norm = (s) => String(s || '').replace(/\s+/g, '').toUpperCase();

async function saveOrderRecord(stripe, session) {
  const store = ordersStore();
  const key = 'order-' + session.id;

  // Stripe can send the same event twice. Never overwrite an order that already exists.
  const existing = await store.get(key, { type: 'text' }).catch(() => null);
  if (existing) return;

  const meta = session.metadata || {};
  const ali = safeJson(meta.ali_items, []);
  const printful = safeJson(meta.printful_items, []);
  const quote = safeJson(meta.ship_quote, null);

  const sd = session.shipping_details || (session.collected_information && session.collected_information.shipping_details) || {};
  const a = sd.address || {};
  const cd = session.customer_details || {};

  const li = await stripe.checkout.sessions.listLineItems(session.id, { limit: 50 });
  const items = (li.data || []).map((x) => ({
    name: x.description || '',
    qty: x.quantity || 1,
    amount: (x.amount_total || 0) / 100,
    care: /^Extended Care/i.test(x.description || ''),
  }));

  const mismatch = !!quote && (
    norm(quote.postal_code) !== norm(a.postal_code) ||
    String(quote.country || '').toUpperCase() !== String(a.country || '').toUpperCase()
  );

  const order = {
    id: session.id,
    created: (session.created || Math.floor(Date.now() / 1000)) * 1000,
    name: cd.name || sd.name || '',
    shipTo: sd.name || cd.name || '',
    email: cd.email || '',
    phone: cd.phone || '',
    address: { line1: a.line1 || '', line2: a.line2 || '', city: a.city || '', state: a.state || '', postal_code: a.postal_code || '', country: a.country || '' },
    items,
    total: (session.amount_total || 0) / 100,
    shippingPaid: ((session.total_details && session.total_details.amount_shipping) || 0) / 100,
    currency: String(session.currency || 'cad').toUpperCase(),
    quote,
    mismatch,
    dropship: ali.length > 0 || printful.length > 0,
    label: null,
  };

  await store.set(key, JSON.stringify(order));

  // Tell the owner there is a new order to ship.
  try {
    if (process.env.GMAIL_USER) {
      const rows = items.map((i) => esc(i.name) + ' x' + esc(i.qty)).join('<br>');
      const where = [order.address.line1, order.address.city, order.address.state, order.address.postal_code, order.address.country].filter(Boolean).join(', ');
      const how = quote ? esc(String(quote.courier_name || '') + ' ' + String(quote.rate_id || '').split('|')[1]) : '(no shipping choice saved)';
      let subject = '🛒 New order - create the shipping label';
      let warn = '';
      if (mismatch) { subject = '⚠️ New order - address differs from the quote'; warn = '<p><b>The address typed at checkout does not match the postal code the customer got a shipping quote for.</b> Check the price before creating the label.</p>'; }
      if (quote && quote.manual) { subject = '🛒 New Canada Post order - ship by hand'; warn += '<p><b>Canada Post order.</b> Ship it by hand with Canada Post, then enter the tracking number in Shipping Labels.</p>'; }
      if (order.dropship) { warn += '<p>This order includes AliExpress or Printful items. Handle shipping for it by hand.</p>'; }
      await sendMail({
        to: process.env.GMAIL_USER,
        subject,
        html: '<p>' + esc(order.name) + ' paid $' + esc(order.total.toFixed(2)) + ' ' + esc(order.currency) + '.</p>' + warn +
          '<p><b>Items:</b><br>' + rows + '</p><p><b>Ship to:</b> ' + esc(where) + '<br><b>Courier chosen:</b> ' + how + '</p>' +
          '<p>Open your dashboard, Shipping Labels, then click Create label.</p>',
      });
    }
  } catch (e) {
    console.error('New order email failed:', e.message);
  }
}

module.exports = { ordersStore, saveOrderRecord };
