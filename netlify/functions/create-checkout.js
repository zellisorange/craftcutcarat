const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { items } = JSON.parse(event.body);
    const canadaOnly = items.some(item => /^CAONL/i.test(String(item.id || '')));
    const goodsTotal = items.reduce((sum, item) => sum + item.price * (item.quantity || 1), 0);
    const insuredShipCents = goodsTotal > 100 ? 2400 + Math.round(goodsTotal * 2.25) : null;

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
    const session = await stripe.checkout.sessions.create({
      line_items,
      metadata: { ali_items: JSON.stringify(aliItems), printful_items: JSON.stringify(printfulItems) },
        mode: 'payment',
      shipping_options: [
        { shipping_rate_data: { type: 'fixed_amount', fixed_amount: { amount: insuredShipCents || 1500, currency: 'cad' }, display_name: insuredShipCents ? 'Insured Courier - Canada (tracked, signature required, insured for full order value)' : 'Canada Post Xpresspost - Canada (tracked, $100 coverage included)' } },
        { shipping_rate_data: { type: 'fixed_amount', fixed_amount: { amount: 2500, currency: 'cad' }, display_name: 'Canada Post Xpresspost USA (tracked, $100 coverage included)' } },
        { shipping_rate_data: { type: 'fixed_amount', fixed_amount: { amount: 4000, currency: 'cad' }, display_name: 'Canada Post International - UK and Australia (tracked, $100 coverage included)' } },
      ].slice(0, canadaOnly ? 1 : 3),
      success_url: 'https://craftcutcarat.com/?payment=success',
      cancel_url: 'https://craftcutcarat.com/?payment=cancelled',
      phone_number_collection: { enabled: true },
      allow_promotion_codes: true,
      shipping_address_collection: {
        allowed_countries: canadaOnly ? ['CA'] : ['CA', 'US', 'GB', 'AU'],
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