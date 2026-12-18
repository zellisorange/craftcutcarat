const { getStore } = require('@netlify/blobs');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'POST only' };

  const sent = event.headers['x-admin-token'] || event.headers['X-Admin-Token'] || '';
  if (!process.env.REVIEW_ADMIN_TOKEN || sent !== process.env.REVIEW_ADMIN_TOKEN) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Not authorized' }) };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const list = Array.isArray(body.list) ? body.list : null;
    if (!list) return { statusCode: 400, body: JSON.stringify({ error: 'Missing list' }) };

    const store = getStore({
      name: 'galaxy-gems-products',
      siteID: process.env.NETLIFY_SITE_ID,
      token: process.env.NETLIFY_ACCESS_TOKEN,
      consistency: 'strong'
    });

    // Optional new image: { id, imageData: "data:image/jpeg;base64,..." }
    if (body.imageData && body.imageId) {
      const m = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(body.imageData);
      if (!m) return { statusCode: 400, body: JSON.stringify({ error: 'Bad image data' }) };
      const safeId = String(body.imageId).replace(/[^a-z0-9-]/gi, '').slice(0, 60) || ('d' + Date.now());
      const key = 'diagrams/' + safeId + '.jpg';
      await store.set(key, Buffer.from(m[2], 'base64'), { metadata: { contentType: m[1] } });
      const src = '/.netlify/functions/get-asset?key=' + encodeURIComponent(key);
      // attach src to the matching list entry
      list.forEach(function (d) { if (d && d.id === body.imageId) d.src = src; });
    }

    await store.setJSON('diagrams.json', list);
    return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, list: list }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
