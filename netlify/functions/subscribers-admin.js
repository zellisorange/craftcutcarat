const crypto = require('crypto');
const { getStore } = require('@netlify/blobs');

function same(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };
  const reply = (code, obj) => ({ statusCode: code, headers, body: JSON.stringify(obj) });

  const real = process.env.REVIEW_ADMIN_TOKEN;
  const sent = event.headers['x-admin-token'] || '';
  if (!real || !sent || !same(sent, real)) return reply(401, { ok: false });

  const store = getStore({ name: 'email-subscribers', siteID: process.env.NETLIFY_SITE_ID, token: process.env.NETLIFY_ACCESS_TOKEN, consistency: 'strong' });

  try {
    if (event.httpMethod === 'POST') {
      const b = JSON.parse(event.body || '{}');
      const email = String(b.email || '').trim().toLowerCase();
      if (!email) return reply(400, { ok: false });
      await store.delete(email);
      return reply(200, { ok: true });
    }
    const { blobs } = await store.list();
    const items = [];
    for (const blob of blobs.slice(0, 2000)) {
      const v = await store.get(blob.key, { type: 'json' });
      if (v) items.push(v);
    }
    items.sort((a, b) => String(b.subscribedAt).localeCompare(String(a.subscribedAt)));
    return reply(200, { ok: true, count: items.length, items });
  } catch (e) {
    console.error('Subscribers admin failed:', e.message);
    return reply(500, { ok: false });
  }
};
