const { sendMail, esc } = require('./lib/notify');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { saveOrderRecord } = require('./lib/orders');
const { markPosItemsSold } = require('./lib/pos-sold');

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
    // Save a record of this order so it shows in the dashboard's Shipping Labels section.
    try { await saveOrderRecord(stripe, session); } catch (e) { console.error('Order record failed:', e.message); }
    // Mark your own pieces in this order as SOLD in the POS and on the website.
    try { await markPosItemsSold(JSON.parse(session.metadata?.pos_ids || '[]'), session); } catch (e) { console.error('POS sold update failed:', e.message); }
    const aliItems = JSON.parse(session.metadata?.ali_items || '[]');
    const printfulItems = JSON.parse(session.metadata?.printful_items || '[]');
    const shipping = (session.shipping_details || session.collected_information?.shipping_details)?.address || {};
    const shipName = (session.shipping_details || session.collected_information?.shipping_details)?.name || 'Customer';

    for (const item of aliItems) {
      try {
          const aliRes = await fetch('https://craftcutcarat.com/.netlify/functions/aliexpress-order', {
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
        const aliOut = await aliRes.json().catch(() => ({}));
        const total = ((session.amount_total || 0) / 100).toFixed(2);
        const who = `${shipName}, ${shipping.line1 || ''}, ${shipping.city || ''} ${shipping.state || ''} ${shipping.postal_code || ''} ${shipping.country || ''}, phone ${session.customer_details?.phone || '(none)'}`;
        if (aliOut.ok) {
          await sendMail({
            to: process.env.GMAIL_USER,
            subject: '✅ AliExpress order placed #' + aliOut.orderId + ' - pay it now',
            html: `<p>Order placed on AliExpress.</p><p><b>AliExpress order:</b> ${esc(aliOut.orderId)}<br><b>Product:</b> ${esc(item.aliId)}<br><b>Option:</b> ${esc(item.sku || '(none)')}<br><b>Qty:</b> ${esc(item.quantity || 1)}<br><b>Customer paid:</b> $${esc(total)}<br><b>Ship to:</b> ${esc(who)}</p><p>Next: open AliExpress, My Orders, Awaiting payment, and pay it.</p>`
          });
        } else {
          await sendMail({
            to: process.env.GMAIL_USER,
            subject: '❌ AliExpress order FAILED - needs your attention',
            html: `<p>A customer paid, but the AliExpress order did not go through.</p><p><b>Reason:</b> ${esc(aliOut.error || 'unknown')}<br><b>Product:</b> ${esc(item.aliId)}<br><b>Option:</b> ${esc(item.sku || '(none)')}<br><b>Qty:</b> ${esc(item.quantity || 1)}<br><b>Customer paid:</b> $${esc(total)}<br><b>Customer email:</b> ${esc(session.customer_details?.email || '')}<br><b>Ship to:</b> ${esc(who)}</p><p>Full response:</p><pre>${esc(JSON.stringify(aliOut.data || aliOut).slice(0, 1500))}</pre><p>Either order it by hand on AliExpress or refund the customer in Stripe.</p>`
          });
        }
      } catch(e) {
        console.error('AliExpress order failed for', item.aliId, e.message);
        await sendMail({ to: process.env.GMAIL_USER, subject: '❌ AliExpress order ERROR - needs your attention', html: `<p>Error: ${esc(e.message)}<br>Product: ${esc(item.aliId)}</p>` });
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

    // Customer confirmation email
    const customerEmail = session.customer_details?.email;
    if (customerEmail) {
      try {
        const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 50 });
        const rows = lineItems.data.map(li => `<tr><td style="padding:6px 0">${esc(li.description)}</td><td style="padding:6px 0;text-align:center">x${esc(li.quantity)}</td></tr>`).join('');
        const paid = ((session.amount_total || 0) / 100).toFixed(2);
        const cur = String(session.currency || 'cad').toUpperCase();
        await sendMail({
          to: customerEmail,
          subject: 'Thank you for your order - Craft Cut Carat',
          html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#2a2540"><h2 style="color:#534AB7">Thank you, ${esc(shipName)}!</h2><p>We got your order and we're getting it ready.</p><table style="width:100%;border-collapse:collapse">${rows}</table><p><b>Total paid:</b> $${esc(paid)} ${esc(cur)}</p><p>Questions? Just reply to this email.</p><p style="color:#534AB7"><b>Craft Cut Carat</b><br>craftcutcarat.com</p></div>`
        });
      } catch (e) {
        console.error('Customer email failed:', e.message);
      }
    }
  }

  return { statusCode: 200, body: JSON.stringify({ received: true }) };
};
