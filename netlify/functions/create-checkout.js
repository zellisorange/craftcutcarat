const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { items, shipping } = JSON.parse(event.body);

    // Live stock check for AliExpress items (fails open if the check itself can't run)
    const stockIds = [...new Set(items.filter(i => i.aliId).map(i => String(i.aliId)))];
    if (stockIds.length) {
      try {
        const base = process.env.URL || 'https://craftcutcarat.com';
        const sr = await fetch(base + '/.netlify/functions/aliexpress-stock?ids=' + stockIds.join(','));
        const sd = await sr.json();
        if (sd && sd.ok && sd.results) {
          const problems = [];
          items.filter(i => i.aliId).forEach(i => {
            const r = sd.results[String(i.aliId)];
            if (!r || r.status === 'unknown') return;
            const qty = i.quantity || 1;
            const skus = r.skus || {};
            const total = Object.keys(skus).reduce((a, k) => a + (Number(skus[k]) || 0), 0);
            const avail = (i.sku && skus[i.sku] !== undefined) ? Number(skus[i.sku]) : total;
            if (r.status === 'out' || avail <= 0) problems.push(i.name + ' is sold out');
            else if (qty > avail) problems.push(i.name + ': only ' + avail + ' left (you asked for ' + qty + ')');
          });
          if (problems.length) {
            return { statusCode: 409, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ error: 'Sorry, ' + problems.join('; ') + '. Please update your cart.' }) };
          }
        }
      } catch (e) { /* stock check failed; do not block the sale */ }
    }
    const canadaOnly = items.some(item => /^CAONL/i.test(String(item.id || '')));
    const goodsTotal = items.reduce((sum, item) => sum + item.price * (item.quantity || 1), 0);

    // ---- Live FlagShip shipping quote ----
    // The price is asked for again here on the server, so it cannot be changed in the browser.
    const fail = (msg) => ({ statusCode: 409, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ error: msg }) });
    const ship = shipping || {};
    const shipCountry = String(ship.country || 'CA').toUpperCase();
    if (canadaOnly && shipCountry !== 'CA') {
      return fail('One of the items in your cart ships within Canada only. Please choose a Canadian address.');
    }
    if (!ship.postal_code || !ship.rate_id) {
      return fail('Please enter your postal code and choose a shipping option first.');
    }
    let chosen = null;
    let quoteInsured = true;
    try {
      const base = process.env.URL || 'https://craftcutcarat.com';
      const rr = await fetch(base + '/.netlify/functions/flagship-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map(i => ({ price: i.price, quantity: i.quantity || 1 })),
          postal_code: ship.postal_code,
          insure: ship.insure !== false,
          country: shipCountry,
          state: ship.state || '',
          city: ship.city || '',
        }),
      });
      const rd = await rr.json();
      if (rd && rd.overCap) return fail(rd.message || 'Please contact us for a custom insured quote.');
      if (!rr.ok || !rd || !Array.isArray(rd.rates) || !rd.rates.length) {
        return fail((rd && rd.error) || 'We could not get a live shipping quote right now. Please try again in a moment.');
      }
      chosen = rd.rates.find(r => r.id === ship.rate_id) || null;
      quoteInsured = rd.insured !== false && !(chosen && chosen.manual);
    } catch (e) {
      return fail('We could not get a live shipping quote right now. Please try again in a moment.');
    }
    if (!chosen) {
      return fail('That shipping option is no longer available. Please get a new shipping quote.');
    }
    const BRANDS = { fedex: 'FedEx', ups: 'UPS', dhl: 'DHL', gls: 'GLS', purolator: 'Purolator', canpar: 'Canpar' };
    const cap = (s) => BRANDS[String(s || '').toLowerCase()] || (String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1));
    let shipLabel = ((String(chosen.service || '').toLowerCase().indexOf(String(chosen.courier_name || '').toLowerCase()) === 0 ? '' : cap(chosen.courier_name) + ' ') + (chosen.service || '')).trim() + (quoteInsured ? ' (tracked, signature required, insured for full order value)' : ' (tracked, not insured)');
    if (chosen.manual) shipLabel = String(chosen.service || 'Canada Post Xpresspost');
    const shipCents = Math.round(Number(chosen.price) * 100);

    const line_items = items.map(item => ({
      price_data: {
        currency: 'cad',
        product_data: {
          name: item.name,
          description: item.description || undefined,
        },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity || 1,
    }));

    const CARE = {
      '1yr': { label: '1 Year', amount: 9000 },
      '3yr': { label: '3 Years', amount: 25000 },
    };
    items.forEach(item => {
      const c = CARE[item.care];
      if (!c) return;
      line_items.push({
        price_data: {
          currency: 'cad',
          product_data: {
            name: 'Extended Care ' + c.label + ': ' + item.name,
            description: 'Repair-and-return service plan',
          },
          unit_amount: c.amount,
        },
        quantity: item.quantity || 1,
      });
    });

    const aliItems = items.filter(i => i.aliId).map(i => ({ aliId: i.aliId, quantity: i.quantity || 1, sku: i.sku || '' }));
    const printfulItems = items.filter(i => i.printfulId).map(i => ({ printfulId: i.printfulId, variantId: i.variantId, quantity: i.quantity || 1, name: i.name }));
    const shipQuote = {
      postal_code: String(ship.postal_code),
      country: shipCountry,
      state: String(ship.state || ''),
      rate_id: chosen.id,
      courier_name: chosen.courier_name,
      courier_code: chosen.courier_code,
      price: chosen.price,
      insured_value: quoteInsured ? Math.max(101, Math.round(goodsTotal)) : 0,
      insured: quoteInsured,
      manual: !!chosen.manual,
    };
    const session = await stripe.checkout.sessions.create({
      line_items,
      metadata: { ali_items: JSON.stringify(aliItems), printful_items: JSON.stringify(printfulItems), ship_quote: JSON.stringify(shipQuote), pos_ids: JSON.stringify(items.filter(i => i.id && !i.aliId && !i.printfulId).map(i => String(i.id)).slice(0, 15)) },
        mode: 'payment',
      shipping_options: [
        { shipping_rate_data: { type: 'fixed_amount', fixed_amount: { amount: shipCents, currency: 'cad' }, display_name: shipLabel } },
      ],
      success_url: 'https://craftcutcarat.com/?payment=success',
      cancel_url: 'https://craftcutcarat.com/?payment=cancelled',
      phone_number_collection: { enabled: true },
      allow_promotion_codes: true,
      shipping_address_collection: {
        allowed_countries: [shipCountry],
      },
    });

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: session.url }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
