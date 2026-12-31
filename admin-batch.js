/* ============================================================
   Craft Cut Carat — Batch Product Tool (admin-batch.js)
   Lives inside the Admin Dashboard (Tools > Batch Product Tool).
   Photos + a keyword  ->  Claude writes the listing  ->  Publish all
   saves each product through the same save-product function as "Add New Gem".
   ============================================================ */
(function () {
  'use strict';
  var MAX = 20, POOL = 4, KEY = 'ccc_claude_key', SET = 'ccc_batch_settings';
  var items = [], uid = 0, busy = false, usage = { i: 0, o: 0 };
  var DEPTS = [['finished', 'Finished Gems'], ['rough', 'Rough Stones'], ['cabbing', 'Cabbing'], ['crystals', 'Crystals'], ['supplies', 'Supplies'], ['merch', 'Merch'], ['jewelry', 'Jewellery']];
  var KIND = { finished: 'finished faceted gem', rough: 'rough gemstone', cabbing: 'cabbing material', crystals: 'crystal specimen', supplies: 'lapidary supply', merch: 'merchandise item', jewelry: 'piece of jewellery' };
  var $ = function (id) { return document.getElementById(id); };
  function say(m) { try { if (typeof toast === 'function') toast(m); } catch (e) {} }

  var SYSTEM = 'You write product listings for a small gemstone cutting business in Cambridge, Ontario. You are shown one photo and some facts. ' +
    'Use ONLY what is visible in the photo or stated in the facts. Never invent carat weight, origin, treatment, dimensions, cut name or whether a stone is natural or lab-grown. ' +
    'If a fact is not given, leave it out. Return ONLY a JSON object, no markdown, with keys: ' +
    '"name" (short product title such as "Padparadscha Sapphire 2.20 ct"; if a size in mm is given, include it in the name and details line, for example "Blue Sapphire Decagon 10 mm"), ' +
    '"sub" (one short line of the known facts, such as "Lab Grown Pink Sapphire, Brilliant 93 Cut"), ' +
    '"desc" (2-3 sentences in the requested voice), "icon" (one fitting emoji).';

  function load(k) { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } }
  function el(t, a, kids) { var e = document.createElement(t); Object.keys(a || {}).forEach(function (k) { if (k === 'text') e.textContent = a[k]; else if (k === 'cls') e.className = a[k]; else if (k === 'css') e.style.cssText = a[k]; else e[k] = a[k]; }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  var INPUT = 'width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:0.5px solid var(--border-light,#444);background:var(--card,#151922);color:var(--text,#eee);font:inherit;font-size:14px;';
  var BTN = 'padding:10px 18px;background:var(--gold,#e8b53a);color:#1A1640;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-size:14px;';
  var GHOST = 'padding:10px 14px;background:transparent;color:var(--text,#eee);border:0.5px solid var(--border-light,#555);border-radius:8px;cursor:pointer;font-size:13px;';
  function lab(t) { return el('div', { text: t, css: 'font-size:12px;color:var(--text-muted,#999);margin:0 0 4px;' }); }
  function field(label, val, on, multi) {
    var inp = multi ? el('textarea', { value: val, css: INPUT + 'min-height:70px;resize:vertical;' }) : el('input', { value: val, css: INPUT });
    inp.addEventListener('input', function () { on(inp.value); });
    return el('div', {}, [lab(label), inp]);
  }

  function shrink(file, max, q) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q));
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('could not read image')); };
      im.src = url;
    });
  }

  function addFiles(fl) {
    var arr = Array.prototype.slice.call(fl).filter(function (f) { return /^image\//.test(f.type); });
    var room = MAX - items.length;
    if (arr.length > room) { say('Max ' + MAX + ' per batch — added the first ' + room); arr = arr.slice(0, room); }
    arr.forEach(function (f) {
      var it = { id: ++uid, keyword: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), price: '', sale: '', size: '', extra: '', status: 'ready', err: '', out: null, api: null, web: null };
      items.push(it);
      Promise.all([shrink(f, 1024, 0.85), shrink(f, 1400, 0.85)]).then(function (r) { it.thumb = r[0]; it.api = r[0].split(',')[1]; it.web = r[1]; draw(); }, function () { it.status = 'error'; it.err = 'could not read image'; draw(); });
    });
    draw();
  }

  function callClaude(it) {
    var s = load(SET), dept = $('bt_dept').value;
    var facts = 'Section: ' + (KIND[dept] || 'item') + '\nKeyword: ' + it.keyword + (it.size ? '\nSize: ' + it.size + ' mm' : '') + (it.extra ? '\nFacts: ' + it.extra : '') + '\nVoice notes: ' + ($('bt_voice').value || '');
    var body = { model: $('bt_model').value, max_tokens: 700, system: SYSTEM, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: it.api } }, { type: 'text', text: facts }] }] };
    var tries = 0;
    function go() {
      return fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': $('bt_key').value.trim(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) })
        .then(function (r) {
          if ((r.status === 429 || r.status === 529 || r.status >= 500) && tries < 3) { tries++; return new Promise(function (ok) { setTimeout(ok, 1500 * tries); }).then(go); }
          return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.error && j.error.message) || ('HTTP ' + r.status)); return j; });
        });
    }
    return go().then(function (j) {
      if (j.usage) { usage.i += j.usage.input_tokens || 0; usage.o += j.usage.output_tokens || 0; }
      var txt = (j.content || []).map(function (c) { return c.text || ''; }).join('');
      var a = txt.indexOf('{'), b = txt.lastIndexOf('}'); if (a < 0 || b < 0) throw new Error('no JSON in reply');
      var o = JSON.parse(txt.slice(a, b + 1));
      it.out = { name: String(o.name || it.keyword), sub: String(o.sub || ''), desc: String(o.desc || ''), icon: String(o.icon || '💎') };
      it.status = 'written';
    });
  }

  function generate() {
    if (!$('bt_key').value.trim()) { say('⚠️ Paste your Claude API key first'); return; }
    saveSettings(); busy = true; usage = { i: 0, o: 0 };
    var queue = items.filter(function (i) { return i.status !== 'published' && i.api; }), total = queue.length, fin = 0;
    function stat() { $('bt_stat').textContent = fin + ' / ' + total + ' written · tokens in ' + usage.i + ' / out ' + usage.o; }
    stat(); draw();
    function worker() {
      var it = queue.shift(); if (!it) return Promise.resolve();
      it.status = 'writing'; it.err = ''; draw();
      return callClaude(it).catch(function (e) { it.status = 'error'; it.err = e.message; }).then(function () { fin++; stat(); draw(); return worker(); });
    }
    var ws = []; for (var k = 0; k < POOL; k++) ws.push(worker());
    Promise.all(ws).then(function () { busy = false; draw(); });
  }

  function price(p) { p = String(p || '').trim(); if (!p) return ''; return /^\d+(\.\d+)?$/.test(p) ? '$' + parseFloat(p).toFixed(2) : p; }

  /* publish ONE AT A TIME — save-product rewrites the whole product list on every call */
  function publish() {
    var dept = $('bt_dept').value, todo = items.filter(function (i) { return i.out && i.status !== 'published'; });
    if (!todo.length) { say('Nothing to publish yet'); return; }
    var noPrice = todo.filter(function (i) { return !price(i.price); });
    if (noPrice.length && !confirm(noPrice.length + ' product(s) have no price. Publish anyway?')) return;
    busy = true; draw(); var done = 0, stop = false;
    function next() {
      var it = todo.shift(); if (!it || stop) return Promise.resolve();
      it.status = 'publishing'; draw();
      var p = { id: 'ccc_' + Date.now() + '_' + it.id, dept: dept, icon: it.out.icon, name: it.out.name, sub: it.out.sub, desc: it.out.desc, price: price(it.price), sale: price(it.sale), etsy: '', status: 'instock', img: '', imgs: [], video: '', custom: true };
      return fetch('/.netlify/functions/save-product', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-token': adminRvToken(false) }, body: JSON.stringify({ product: p, imageData: it.web }) })
        .then(function (r) {
          if (r.status === 401) { try { sessionStorage.removeItem('ccc_rv_token'); } catch (e) {} stop = true; throw new Error('admin token not accepted — try again'); }
          return r.json();
        })
        .then(function (res) {
          if (!res || !res.ok) throw new Error((res && res.error) || 'save failed');
          var saved = res.product || p, all = [];
          try { all = JSON.parse(localStorage.getItem('ccc_products') || '[]'); } catch (e) {}
          var ix = all.findIndex(function (x) { return x.id === saved.id; }); if (ix >= 0) all[ix] = saved; else all.push(saved);
          try { localStorage.setItem('ccc_products', JSON.stringify(all)); } catch (e) {}
          it.status = 'published'; done++;
        })
        .catch(function (e) { it.status = 'error'; it.err = e.message; })
        .then(function () { draw(); return next(); });
    }
    next().then(function () {
      busy = false; draw(); say('💎 ' + done + ' product' + (done === 1 ? '' : 's') + ' published');
      if (done && typeof adminShowDept === 'function') { try { adminCurrentDept = dept; } catch (e) {} }
    });
  }

  function saveSettings() { try { localStorage.setItem(KEY, $('bt_key').value.trim()); localStorage.setItem(SET, JSON.stringify({ model: $('bt_model').value, voice: $('bt_voice').value })); } catch (e) {} }

  function draw() {
    var list = $('bt_list'); if (!list) return;
    list.textContent = '';
    items.forEach(function (it, n) {
      var col = it.status === 'published' ? '#6fcf97' : it.status === 'error' ? '#f09595' : it.status === 'writing' || it.status === 'publishing' ? '#EF9F27' : 'var(--text-muted,#999)';
      var rm = el('button', { text: 'Remove', css: GHOST }); rm.onclick = function () { if (busy) return; items = items.filter(function (x) { return x !== it; }); draw(); };
      var head = el('div', { css: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;' }, [el('strong', { text: '#' + (n + 1) }), el('span', { text: it.status === 'error' ? 'error: ' + it.err : it.status, css: 'font-size:11px;padding:2px 8px;border-radius:99px;border:1px solid ' + col + ';color:' + col + ';' })]);
      if (it.status !== 'published') head.appendChild(rm);
      var body = el('div', { css: 'min-width:0;' }, [head, el('div', { css: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:8px;' }, [
        field('Keyword', it.keyword, function (v) { it.keyword = v; }),
        field('Price (e.g. 425)', it.price, function (v) { it.price = v; }),
        field('Size in mm (e.g. 10)', it.size, function (v) { it.size = v; }),
        field('Sale price (optional)', it.sale, function (v) { it.sale = v; }),
        field('Facts you know (optional)', it.extra, function (v) { it.extra = v; })])]);
      if (it.out) {
        var o = it.out;
        body.appendChild(el('div', { css: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:8px;' }, [
          field('Product name', o.name, function (v) { o.name = v; }), field('Details line', o.sub, function (v) { o.sub = v; }), field('Emoji', o.icon, function (v) { o.icon = v; })]));
        body.appendChild(el('div', { css: 'margin-top:8px;' }, [field('Description', o.desc, function (v) { o.desc = v; }, true)]));
      }
      list.appendChild(el('div', { css: 'display:grid;grid-template-columns:84px 1fr;gap:12px;background:var(--card,#151922);border:0.5px solid var(--border,#333);border-radius:12px;padding:12px;margin-bottom:12px;' }, [
        el('img', { src: it.thumb || '', alt: '', css: 'width:84px;height:84px;object-fit:cover;border-radius:8px;background:#000;' }), body]));
    });
    var go = $('bt_go'), pub = $('bt_pub');
    if (go) go.disabled = busy || !items.length || items.some(function (i) { return !i.api; });
    if (pub) pub.disabled = busy || !items.some(function (i) { return i.out && i.status !== 'published'; });
    if (go) go.style.opacity = go.disabled ? '.45' : '1'; if (pub) pub.style.opacity = pub.disabled ? '.45' : '1';
  }

  window.renderBatchTool = function () {
    var main = $('adminMain'); if (!main) return;
    var s = load(SET), key = ''; try { key = localStorage.getItem(KEY) || ''; } catch (e) {}
    var cur = (typeof adminCurrentDept === 'string' && DEPTS.some(function (d) { return d[0] === adminCurrentDept; })) ? adminCurrentDept : 'finished';
    main.innerHTML = '';
    main.appendChild(el('div', { cls: 'admin-section-header' }, [el('div', { cls: 'admin-section-title', text: '🪄 Batch Product Tool' })]));
    main.appendChild(el('p', { text: 'Add up to 20 photos with a short keyword each. Claude writes the listing from the photo and your facts — it will not invent specs. Edit anything, then Publish all.', css: 'font-size:13px;color:var(--text-muted,#999);margin:0 0 14px;' }));

    var key_i = el('input', { id: 'bt_key', type: 'password', value: key, placeholder: 'sk-ant-...', autocomplete: 'off', css: INPUT });
    var model = el('select', { id: 'bt_model', css: INPUT }, [['claude-sonnet-5-5', 'Sonnet 5.5 (recommended)'], ['claude-haiku-5-5', 'Haiku 5.5 (cheapest)'], ['claude-opus-5-5', 'Opus 5.5 (best writing)']].map(function (m) { return el('option', { value: m[0], text: m[1] }); }));
    if (s.model) model.value = s.model;
    var dept = el('select', { id: 'bt_dept', css: INPUT }, DEPTS.map(function (d) { return el('option', { value: d[0], text: d[1] }); })); dept.value = cur;
    var voice = el('textarea', { id: 'bt_voice', css: INPUT + 'min-height:64px;resize:vertical;', value: s.voice || 'Craft Cut Carat — small-batch gems cut by Ellis in Cambridge, Ontario. Warm, confident, specific. 2–3 short sentences, no hype, no cliches.' });
    var forget = el('button', { text: 'Forget saved key', css: GHOST }); forget.onclick = function () { try { localStorage.removeItem(KEY); } catch (e) {} key_i.value = ''; };
    [key_i, model, voice].forEach(function (x) { x.addEventListener('change', saveSettings); });
    main.appendChild(el('div', { css: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:12px;' }, [
      el('div', {}, [lab('Claude API key (stays in this browser only)'), key_i]),
      el('div', {}, [lab('Model'), model]),
      el('div', {}, [lab('Publish to department'), dept])]));
    main.appendChild(el('div', { css: 'margin-bottom:12px;' }, [lab('Voice / style notes'), voice, el('div', { css: 'margin-top:8px;' }, [forget])]));

    var drop = el('div', { text: 'Tap to choose photos (up to 20) — one photo = one product', css: 'border:2px dashed var(--border-light,#555);border-radius:12px;padding:26px;text-align:center;color:var(--text-muted,#999);cursor:pointer;margin-bottom:14px;' });
    var fi = el('input', { type: 'file', accept: 'image/*', multiple: true, css: 'display:none;' });
    drop.onclick = function () { fi.click(); }; fi.onchange = function () { addFiles(fi.files); fi.value = ''; };
    drop.ondragover = function (e) { e.preventDefault(); }; drop.ondrop = function (e) { e.preventDefault(); addFiles(e.dataTransfer.files); };
    main.appendChild(drop); main.appendChild(fi);
    main.appendChild(el('div', { id: 'bt_list' }));

    var go = el('button', { id: 'bt_go', text: '✨ Write descriptions', css: BTN }); go.onclick = generate;
    var pub = el('button', { id: 'bt_pub', text: '🚀 Publish all', css: BTN }); pub.onclick = publish;
    var clr = el('button', { text: 'Clear all', css: GHOST }); clr.onclick = function () { if (busy) return; if (!items.length || confirm('Remove everything from this batch?')) { items = []; draw(); } };
    main.appendChild(el('div', { css: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:6px;' }, [go, pub, clr, el('span', { id: 'bt_stat', css: 'font-size:12px;color:var(--text-muted,#999);' })]));
    draw();
  };
})();
