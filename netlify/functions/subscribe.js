const { getStore } = require('@netlify/blobs');
const { sendMail } = require('./lib/notify');

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };
  const reply = (code, obj) => ({ statusCode: code, headers, body: JSON.stringify(obj) });
  if (event.httpMethod !== 'POST') return reply(405, { ok: false });

  let email = '', consent = false, trap = '';
  try {
    const b = JSON.parse(event.body || '{}');
    email = String(b.email || '').trim().toLowerCase();
    consent = b.consent === true;
    trap = String(b.website || '');
  } catch (e) {}

  if (trap) return reply(200, { ok: true });
  if (!consent) return reply(400, { ok: false, error: 'Please agree to receive emails.' });
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return reply(400, { ok: false, error: 'Please enter a valid email.' });
  }

  try {
    const store = getStore({ name: 'email-subscribers', siteID: process.env.NETLIFY_SITE_ID, token: process.env.NETLIFY_ACCESS_TOKEN, consistency: 'strong' });
    const existing = await store.get(email);
    if (existing) return reply(200, { ok: true, already: true });
    await store.setJSON(email, { email, subscribedAt: new Date().toISOString(), source: 'welcome-popup', consent: true });
  } catch (e) {
    console.error('Subscribe save failed:', e.message);
    return reply(500, { ok: false, error: 'Something went wrong. Please try again.' });
  }

  await sendMail({
    to: email,
    subject: 'Welcome to Craft Cut Carat - your 10% code inside',
    html: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#2a2540"><h2 style="color:#534AB7">Welcome to Craft Cut Carat!</h2><p>Thanks for joining our list. Here is your 10% off your first order:</p><p style="font-size:26px;font-weight:bold;letter-spacing:2px;color:#534AB7;border:2px dashed #534AB7;display:inline-block;padding:10px 22px;border-radius:8px">WELCOME10</p><p>Enter it in the promo code box at checkout on craftcutcarat.com.</p><p style="font-size:12px;color:#777">You are getting this because you signed up on craftcutcarat.com. To unsubscribe, just reply to this email with the word UNSUBSCRIBE.</p><p style="color:#534AB7"><b>Craft Cut Carat</b><br>Cambridge, Ontario</p></div>'
  });

  return reply(200, { ok: true });
};
