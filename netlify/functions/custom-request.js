const notify = require('./lib/notify');
const sendMail = notify.sendMail || notify;

const OWNER = 'gemsgalaxie@gmail.com, hello@craftcutcarat.com';

const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => String(s || '').slice(0, n);

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ ok: false, error: 'Method not allowed' }) };
  }
  let d;
  try { d = JSON.parse(event.body || '{}'); }
  catch (e) { return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Bad request' }) }; }

  // Honeypot: bots fill this hidden field. Pretend success.
  if (d.website) return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };

  const name = clip(d.name, 100).trim();
  const email = clip(d.email, 150).trim();
  const cut = clip(d.cut, 100).trim();
  const size = clip(d.size, 100).trim();
  const notes = clip(d.notes, 1500).trim();
  const rough = Array.isArray(d.rough) ? d.rough.slice(0, 20).map((r) => clip(r, 80)) : [];

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !cut || !rough.length) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Please fill in your name, a valid email, a cut and a rough.' }) };
  }

  const html = `
    <h2>New custom cut request</h2>
    <p><b>Name:</b> ${esc(name)}</p>
    <p><b>Email (reply to this):</b> <a href="mailto:${esc(email)}">${esc(email)}</a></p>
    <p><b>Cut:</b> ${esc(cut)}</p>
    <p><b>Rough:</b> ${esc(rough.join(', '))}</p>
    <p><b>Finished size:</b> ${esc(size) || 'not given'}</p>
    <p><b>Notes:</b><br>${esc(notes).replace(/\n/g, '<br>') || 'none'}</p>
  `;

  try {
    await sendMail({ to: OWNER, subject: 'Custom cut request: ' + cut + ' from ' + name, html });
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
  } catch (e) {
    console.error('custom-request mail error', e);
    return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: 'Could not send right now. Please try again later.' }) };
  }
};
