const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  const sig = event.headers['stripe-signature'];
  let stripeEvent;
  try {
    stripeEvent = stripe.webhooks.constructEvent(
      event.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return { statusCode: 400, body: `Webhook Error: ${err.message}` };
  }

  if (stripeEvent.type === 'checkout.session.completed') {
    const session = stripeEvent.data.object;
    const aliItems = JSON.parse(session.metadata?.ali_items || '[]');
    const printfulItems = JSON.parse(session.metadata?.printful_items || '[]');
    const shipping = session.shipping_details?.address || {};
    const shipName = session.shipping_details?.name || 'Customer';

    for (const item of aliItems) {
      try {
        await fetch('https://craftcutcarat.com/.netlify/functions/aliexpress-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: shipName,
            addressLine1: shipping.line1 || '',
            city: shipping.city || '',
            province: shipping.state || '',
            country: shipping.country || 'CA',
            zip: shipping.postal_code || '',
            phone: session.customer_details?.phone || '0000000000',
            productId: item.aliId,
            quantity: item.quantity || 1, skuAttr: item.sku || ''
          })
        });
      } catch(e) {
        console.error('AliExpress order failed for', item.aliId, e.message);
      }
    }

    for (const item of printfulItems) {
      try {
        await fetch('https://craftcutcarat.com/.netlify/functions/printful-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipient: {
              name: shipName,
              address1: shipping.line1 || '',
              city: shipping.city || '',
              state_code: shipping.state || '',
              country_code: shipping.country || 'CA',
              zip: shipping.postal_code || ''
            },
            items: [{
              variant_id: item.variantId,
              quantity: item.quantity || 1,
              name: item.name
            }]
          })
        });
      } catch(e) {
        console.error('Printful order failed for', item.printfulId, e.message);
      }
    }
  }

  return { statusCode: 200, body: JSON.stringify({ received: true }) };
};
