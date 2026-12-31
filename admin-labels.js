/* ============================================================
   Craft Cut Carat - Shipping Labels (admin-labels.js)
   Dashboard > Shipping Labels. Lists paid orders, creates the FlagShip
   label with one click, then lets you print it. Customer text is only
   ever inserted with textContent, never as HTML.
   ============================================================ */
(function () {
  'use strict';
  var orders = [], filter = 'toship', loading = false, note = '';
  var INPUT_BTN = 'padding:9px 16px;background:var(--gold,#e8b53a);color:#1A1640;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-size:13px;';
  var GHOST = 'padding:8px 12px;background:transparent;color:var(--text,#eee);border:0.5px solid var(--border-light,#555);border-radius:8px;cursor:pointer;font-size:12px;text-decoration:none;display:inline-block;';

  function el(t, a, kids) {
    var e = document.createElement(t);
    Object.keys(a || {}).forEach(function (k) {
      if (k === 'text') e.textContent = a[k]; else if (k === 'css') e.style.cssText = a[k]; else if (k === 'cls') e.className = a[k]; else e[k] = a[k];
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function say(m) { try { if (typeof toast === 'function') toast(m); } catch (e) {} }

  async function token() {
    var t = '';
    try { if (typeof adminRvToken === 'function') t = await Promise.resolve(adminRvToken()); } catch (e) {}
    if (!t) { try { t = sessionStorage.getItem('ccc_rv_token') || ''; } catch (e) {} }
    return t;
  }
  async function api(body) {
    var t = await token();
    if (!t) throw new Error('Not signed in to the admin area.');
    var r = await fetch('/.netlify/functions/ship-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-token': t },
      body: JSON.stringify(body),
    });
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok) { var e = new Error(d.error || ('Error ' + r.status)); e.data = d; e.status = r.status; throw e; }
    return d;
  }

  function addrLine(a) {
    a = a || {};
    return [a.line1, a.line2, a.city, a.state, a.postal_code, a.country].filter(Boolean).join(', ');
  }
  function courierName(o) {
    var q = o.quote || {};
    var svc = String(q.rate_id || '').split('|')[1] || '';
    return [q.courier_name, svc].filter(Boolean).join(' ');
  }
  function labelUrl(v) {
    if (!v) return '';
    if (typeof v === 'string') return v;
    return v.url || v.href || '';
  }
  function copy(text, what) {
    try { navigator.clipboard.writeText(text); say(what + ' copied'); } catch (e) { window.prompt('Copy this:', text); }
  }

  function badge(text, color) {
    return el('span', { text: text, css: 'display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:' + color + ';color:#1A1640;margin-right:6px;' });
  }

  function card(o) {
    var box = el('div', { css: 'background:var(--card,#151922);border:0.5px solid var(--border,#333);border-radius:12px;padding:14px 16px;margin-bottom:12px;' });
    var top = el('div', { css: 'display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px;' }, [
      el('div', { text: (o.name || 'Customer') + '  -  $' + Number(o.total || 0).toFixed(2) + ' ' + (o.currency || 'CAD'), css: 'font-weight:700;color:var(--text,#eee);' }),
      el('div', { text: new Date(o.created).toLocaleString(), css: 'font-size:12px;color:var(--text-muted,#999);' }),
    ]);
    box.appendChild(top);

    var flags = el('div', { css: 'margin-bottom:6px;' });
    if (o.label) flags.appendChild(badge('LABEL CREATED', '#7bd88f')); else flags.appendChild(badge('TO SHIP', '#e8b53a'));
    if (o.mismatch) flags.appendChild(badge('ADDRESS DIFFERS FROM QUOTE', '#ff8a80'));
    if (o.quote && o.quote.manual) flags.appendChild(badge('CANADA POST - ship by hand', '#9ecbff'));
    if (o.dropship) flags.appendChild(badge('AliExpress/Printful - ship by hand', '#9ecbff'));
    box.appendChild(flags);

    var items = (o.items || []).map(function (i) { return i.name + ' x' + i.qty; }).join('  |  ');
    box.appendChild(el('div', { text: items, css: 'font-size:13px;color:var(--text,#eee);margin-bottom:6px;' }));

    var shipTo = (o.shipTo || o.name || '') + ', ' + addrLine(o.address) + (o.phone ? '  |  ' + o.phone : '') + (o.email ? '  |  ' + o.email : '');
    box.appendChild(el('div', { text: 'Ship to: ' + shipTo, css: 'font-size:13px;color:var(--text-muted,#999);margin-bottom:4px;' }));

    if (o.quote) {
      var cour = courierName(o) + '   |   customer paid $' + Number(o.shippingPaid || 0).toFixed(2) + ' shipping' + (Number(o.quote.insured_value || 0) > 0 ? '   |   insured for $' + Number(o.quote.insured_value).toFixed(0) : (o.quote.manual ? '   |   Canada Post: up to $100 coverage included' : '   |   NOT INSURED (customer chose no insurance)'));
      box.appendChild(el('div', { text: 'Courier: ' + cour, css: 'font-size:13px;color:var(--text-muted,#999);margin-bottom:8px;' }));
    }
    if (o.mismatch && o.quote) {
      box.appendChild(el('div', { text: 'The customer was quoted for ' + (o.quote.postal_code || '') + ' (' + (o.quote.country || '') + ') but typed a different address at checkout. Check the price still covers it.', css: 'font-size:12px;color:#ff8a80;margin-bottom:8px;' }));
    }

    var row = el('div', { css: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' });
    var status = el('span', { css: 'font-size:12px;color:var(--text-muted,#999);' });

    if (o.label) {
      var l = o.label, reg = labelUrl(l.labels && l.labels.regular), thr = labelUrl(l.labels && l.labels.thermal);
      if (reg) row.appendChild(el('a', { text: '🖨 Print label', href: reg, target: '_blank', rel: 'noopener', css: INPUT_BTN + 'text-decoration:none;display:inline-block;' }));
      if (thr) row.appendChild(el('a', { text: 'Thermal label', href: thr, target: '_blank', rel: 'noopener', css: GHOST }));
      if (l.tracking_number) {
        row.appendChild(el('span', { text: 'Tracking: ' + l.tracking_number, css: 'font-size:13px;color:var(--text,#eee);' }));
        var cb = el('button', { text: 'Copy tracking', css: GHOST }); cb.onclick = function () { copy(l.tracking_number, 'Tracking number'); }; row.appendChild(cb);
      }
      if (!reg && !thr && !l.manual) row.appendChild(el('span', { text: 'Label booked, but no label link came back. Open FlagShip, Shipments, to print it. Shipment ' + (l.shipment_id || ''), css: 'font-size:12px;color:#ff8a80;' }));
    } else if (!o.dropship && o.quote && o.quote.manual) {
      row.appendChild(el('span', { text: 'Ship by hand with Canada Post, then enter the tracking number:', css: 'font-size:12px;color:var(--text-muted,#999);' }));
      var ti = el('input', { placeholder: 'Tracking number', css: 'padding:8px;border-radius:8px;border:0.5px solid var(--border-light,#555);background:transparent;color:var(--text,#eee);font-size:13px;min-width:200px;' });
      var mb = el('button', { text: 'Mark as shipped', css: INPUT_BTN });
      mb.onclick = function () { markManual(o, ti, mb, status); };
      row.appendChild(ti); row.appendChild(mb);
    } else if (!o.dropship) {
      var b = el('button', { text: 'Create label', css: INPUT_BTN });
      b.onclick = function () { createLabel(o, b, status, false); };
      row.appendChild(b);
    }
    var ca = el('button', { text: 'Copy address', css: GHOST });
    ca.onclick = function () { copy((o.shipTo || o.name || '') + '\n' + addrLine(o.address), 'Address'); };
    row.appendChild(ca);
    row.appendChild(status);
    box.appendChild(row);
    return box;
  }

  async function markManual(o, input, btn, status) {
    var t = (input.value || '').trim();
    if (!t) { status.textContent = 'Enter the tracking number first.'; status.style.color = '#ff8a80'; return; }
    btn.disabled = true; btn.textContent = 'Saving...'; status.textContent = '';
    try {
      var d = await api({ action: 'manual', id: o.id, tracking: t });
      var i = orders.findIndex(function (x) { return x.id === o.id; });
      if (i >= 0) orders[i] = d.order;
      say('Marked as shipped');
      draw();
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Mark as shipped';
      status.textContent = e.message; status.style.color = '#ff8a80';
    }
  }

  async function createLabel(o, btn, status, confirmed) {
    if (!confirmed && !window.confirm('Create the shipping label for ' + (o.name || 'this order') + '?\n\nThis books ' + courierName(o) + ' and charges your FlagShip account.')) return;
    btn.disabled = true; btn.textContent = 'Creating...'; status.textContent = '';
    try {
      var d = await api({ action: 'label', id: o.id, confirmMismatch: confirmed });
      var i = orders.findIndex(function (x) { return x.id === o.id; });
      if (i >= 0) orders[i] = d.order;
      say('Label created');
      draw();
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Create label';
      if (e.data && e.data.needsConfirm) {
        if (window.confirm(e.message + '\n\nCreate the label anyway?')) return createLabel(o, btn, status, true);
        return;
      }
      status.textContent = e.message;
      status.style.color = '#ff8a80';
    }
  }

  function draw() {
    var main = document.getElementById('adminMain');
    if (!main) return;
    main.textContent = '';
    var head = el('div', { cls: 'admin-section-header' }, [el('div', { cls: 'admin-section-title', text: '📦 Shipping Labels' })]);
    main.appendChild(head);

    var bar = el('div', { css: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;align-items:center;' });
    [['toship', 'To ship'], ['shipped', 'Shipped'], ['all', 'All']].forEach(function (f) {
      var b = el('button', { text: f[1], css: filter === f[0] ? INPUT_BTN : GHOST });
      b.onclick = function () { filter = f[0]; draw(); };
      bar.appendChild(b);
    });
    var rf = el('button', { text: '↻ Refresh', css: GHOST }); rf.onclick = load; bar.appendChild(rf);
    main.appendChild(bar);

    if (note) main.appendChild(el('div', { text: note, css: 'color:#ff8a80;font-size:13px;margin-bottom:10px;' }));
    if (loading) { main.appendChild(el('div', { text: 'Loading orders...', css: 'color:var(--text-muted,#999);' })); return; }

    var list = orders.filter(function (o) {
      if (filter === 'toship') return !o.label && !o.dropship;
      if (filter === 'shipped') return !!o.label;
      return true;
    });
    if (!list.length) {
      main.appendChild(el('div', { text: filter === 'toship' ? 'Nothing waiting to ship. New paid orders show up here.' : 'No orders here yet.', css: 'color:var(--text-muted,#999);padding:1rem 0;' }));
      return;
    }
    list.forEach(function (o) { main.appendChild(card(o)); });
  }

  async function load() {
    loading = true; note = ''; draw();
    try { var d = await api({ action: 'list' }); orders = d.orders || []; }
    catch (e) { note = e.message; }
    loading = false; draw();
  }

  window.renderShipLabels = load;
})();
