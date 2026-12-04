/* Craft Cut Carat — site search in the Store (hamburger) menu */
(function(){
  'use strict';
  var panel = document.getElementById('gsPanel');
  if (!panel || document.getElementById('cccSearchBox')) return;

  // ---------- styles ----------
  var st = document.createElement('style');
  st.textContent =
    '#cccSearchBox{padding:.85rem 1.25rem .35rem;flex-shrink:0;position:relative;}'+
    '#cccSearchInput{width:100%;padding:11px 36px 11px 38px;border-radius:12px;border:1px solid rgba(127,119,221,.45);background:var(--card,#16122e);color:var(--text,#e8e0ff);font-size:14px;font-family:inherit;outline:none;box-sizing:border-box;}'+
    '#cccSearchInput:focus{border-color:#7c6fe0;box-shadow:0 0 0 3px rgba(124,111,224,.25);}'+
    '#cccSearchInput::-webkit-search-cancel-button,#cccSearchInput::-webkit-search-decoration{-webkit-appearance:none;display:none;}'+
    '#cccSearchInput::placeholder{color:var(--text-muted,#9a93c9);}'+
    '#cccSearchBox .ccc-s-ico{position:absolute;left:2rem;top:50%;transform:translateY(-35%);font-size:14px;pointer-events:none;opacity:.7;}'+
    '#cccSearchBox .ccc-s-clear{position:absolute;right:1.7rem;top:50%;transform:translateY(-35%);border:none;background:transparent;color:var(--text-muted,#9a93c9);font-size:15px;cursor:pointer;display:none;padding:4px;}'+
    '#cccSearchResults{display:none;flex:1;overflow-y:auto;padding:.3rem 1rem 2rem;}'+
    '#cccSearchResults .ccc-s-group{font-size:10px;letter-spacing:.15em;text-transform:uppercase;color:var(--text-muted,#9a93c9);padding:.8rem .3rem .35rem;font-weight:700;}'+
    '#cccSearchResults .ccc-s-row{display:flex;align-items:center;gap:11px;padding:9px 10px;border-radius:10px;cursor:pointer;border:0.5px solid transparent;}'+
    '#cccSearchResults .ccc-s-row:hover,#cccSearchResults .ccc-s-row.ccc-s-on{background:rgba(124,111,224,.16);border-color:rgba(127,119,221,.4);}'+
    '#cccSearchResults .ccc-s-icon{font-size:24px;flex-shrink:0;width:44px;text-align:center;}'+
    '#cccSearchResults .ccc-s-icon img{width:44px;height:44px;object-fit:cover;object-position:top;border-radius:8px;display:block;border:1px solid rgba(127,119,221,.35);}'+
    '#cccSearchResults .ccc-s-info{flex:1;min-width:0;}'+
    '#cccSearchResults .ccc-s-name{font-size:13px;font-weight:600;color:var(--text,#e8e0ff);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'+
    '#cccSearchResults .ccc-s-sub{font-size:11px;color:var(--text-muted,#9a93c9);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;}'+
    '#cccSearchResults .ccc-s-price{font-size:12px;font-weight:700;color:var(--tz-bright,#a99bff);flex-shrink:0;}'+
    '#cccSearchResults mark{background:rgba(240,192,96,.35);color:inherit;border-radius:3px;padding:0 1px;}'+
    '#cccSearchResults .ccc-s-empty{text-align:center;padding:2rem 1rem;color:var(--text-muted,#9a93c9);font-size:13px;line-height:1.6;}'+
    '#gsPanel.ccc-searching .gs-panel-eyebrow,#gsPanel.ccc-searching .gs-tab-list{display:none;}'+
    '#gsPanel.ccc-searching #cccSearchResults{display:block;}'+
    '#gsPanel.ccc-searching #cccSearchBox .ccc-s-clear{display:block;}';
  document.head.appendChild(st);

  // ---------- markup (inserted right under the menu header) ----------
  var box = document.createElement('div');
  box.id = 'cccSearchBox';
  box.innerHTML = '<span class="ccc-s-ico">🔍</span><form id="cccSearchForm" autocomplete="off" onsubmit="return false" style="display:contents"><input id="cccSearchInput" name="ccc_site_q" type="search" inputmode="search" enterkeyhint="search" role="searchbox" placeholder="Search products, gems, pages…" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" readonly data-lpignore="true" data-1p-ignore="true" data-form-type="other" aria-label="Search the site"></form><button class="ccc-s-clear" type="button" aria-label="Clear search">✕</button>';
  var results = document.createElement('div');
  results.id = 'cccSearchResults';
  var head = panel.querySelector('.gs-panel-head');
  if (head && head.nextSibling) { panel.insertBefore(box, head.nextSibling); } else { panel.insertBefore(box, panel.firstChild); }
  panel.insertBefore(results, box.nextSibling);

  var input = document.getElementById('cccSearchInput');
  // stop the browser from autofilling saved emails/passwords into the search box
  input.addEventListener('focus', function(){ input.removeAttribute('readonly'); });
  // if the browser fills an email in before the visitor has typed anything, wipe it
  var typed = false;
  input.addEventListener('keydown', function(){ typed = true; });
  input.addEventListener('paste', function(){ typed = true; });
  input.addEventListener('input', function(){ if (!typed && /@/.test(input.value)) { input.value = ''; } });
  setTimeout(function(){ if (!panel.classList.contains('ccc-searching')) input.value = ''; }, 400);
  setTimeout(function(){ if (!panel.classList.contains('ccc-searching')) input.value = ''; }, 1800);
  var clearBtn = box.querySelector('.ccc-s-clear');

  // ---------- helpers ----------
  function norm(s){ return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[’']/g,''); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function readJSON(k){ try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch(e){ return []; } }
  function hl(text, terms){
    text = String(text == null ? '' : text);
    var ts = terms.filter(Boolean).map(function(t){ return t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); });
    if (!ts.length) return esc(text);
    var re = new RegExp('(' + ts.join('|') + ')', 'ig');
    return text.split(re).map(function(part, k){ return k % 2 ? '<mark>' + esc(part) + '</mark>' : esc(part); }).join('');
  }
  function score(fields, terms){
    // every term must appear somewhere; lower score = better
    var best = 0;
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i], hit = -1;
      for (var f = 0; f < fields.length; f++) {
        var idx = fields[f].indexOf(t);
        if (idx >= 0) { var s = f * 10 + (idx === 0 ? 0 : (fields[f].charAt(idx-1) === ' ' ? 1 : 3)); if (hit < 0 || s < hit) hit = s; }
      }
      if (hit < 0) return -1;
      best += hit;
    }
    return best;
  }

  // ---------- sync products (same sources the shop pages use) ----------
  var merchItems = [], lastSync = 0, syncing = false;
  function sync(){
    if (syncing || Date.now() - lastSync < 60000) return;
    syncing = true;
    var jobs = [];
    jobs.push(fetch('/.netlify/functions/get-products').then(function(r){ return r.json(); }).then(function(resp){
      var gp = (resp && resp.products) || (Array.isArray(resp) ? resp : []);
      var gd = (resp && resp.deleted) || [];
      if (gp.length) {
        var local = readJSON('ccc_products');
        gp.forEach(function(p){
          var li = -1;
          for (var k = 0; k < local.length; k++) { if (local[k].id === p.id) { li = k; break; } }
          if (li >= 0) local[li] = p; else local.push(p);
        });
        localStorage.setItem('ccc_products', JSON.stringify(local));
      }
      if (gd.length) {
        var ld = readJSON('ccc_deleted');
        var merged = ld.slice();
        gd.forEach(function(d){ if (merged.indexOf(d) < 0) merged.push(d); });
        if (merged.length !== ld.length) localStorage.setItem('ccc_deleted', JSON.stringify(merged));
      }
    }).catch(function(){}));
    jobs.push(fetch('/.netlify/functions/printful-products').then(function(r){ return r.json(); }).then(function(pf){
      if (!Array.isArray(pf)) return;
      merchItems = pf.map(function(p){
        return { icon: '👕', name: p.name, sub: p.description || 'Craft Cut Carat merch',
                 price: p.retail_costs ? '$' + parseFloat(p.retail_costs.total).toFixed(2) : 'See store',
                 img: p.thumbnail_url || '', printful_id: p.id };
      });
    }).catch(function(){}));
    Promise.all(jobs).then(function(){
      syncing = false; lastSync = Date.now();
      if (input.value.trim()) run(input.value);
    });
  }

  // ---------- data sources ----------
  function cleanSub(t){ return String(t == null ? '' : t).replace(/AliExpress Dropship/gi, 'Cambridge, ON · Canada'); }
  function productItems(){
    var list = [];
    var data = (typeof STORE_DATA !== 'undefined') ? STORE_DATA : {};
    var hidden = readJSON('ccc_hidden'), deleted = readJSON('ccc_deleted');
    var custom = readJSON('ccc_products');
    var promoted = {};
    custom.forEach(function(p){ promoted[p.dept + '::' + p.name] = 1; });
    Object.keys(data).forEach(function(dept){
      var d = data[dept]; if (!d || !d.items) return;
      d.items.forEach(function(it){
        var key = dept + '::' + it.name;
        if (hidden.indexOf(key) >= 0 || deleted.indexOf(key) >= 0 || promoted[key]) return;
        list.push({ item: it, dept: dept, deptTitle: d.title || dept, deptIcon: d.icon || '' });
      });
    });
    var md = data.merch || {};
    if (!(md.items && md.items.length) && merchItems.length) {
      merchItems.forEach(function(it){ list.push({ item: it, dept: 'merch', deptTitle: md.title || 'Merch', deptIcon: md.icon || '👕' }); });
    }
    custom.forEach(function(p){
      if (!p || !p.name) return;
      var d = data[p.dept] || {};
      if (p.status === 'hidden' || hidden.indexOf(p.dept + '::' + p.name) >= 0) return;
      list.push({ item: p, dept: p.dept, deptTitle: d.title || p.dept || '', deptIcon: d.icon || '' });
    });
    return list;
  }
  function gemItems(){
    var gems = window.CCCGEMS || {};
    var srcs = (window.CCCGlobe && window.CCCGlobe._sources) || [];
    return Object.keys(gems).map(function(n){
      var where = [];
      srcs.forEach(function(s){ if (s.gems.indexOf(n) >= 0) where.push(s.name); });
      return { name: n, info: gems[n], where: where };
    });
  }
  function countryItems(){
    var srcs = (window.CCCGlobe && window.CCCGlobe._sources) || [];
    return srcs.map(function(s, i){ return { idx: i, s: s }; });
  }
  function pageItems(){
    var out = [];
    var nav = document.querySelector('.nav-links');
    if (nav) Array.prototype.forEach.call(nav.children, function(el){
      var t = (el.textContent || '').replace(/\s+/g,' ').trim();
      if (t) out.push({ label: t, el: el });
    });
    return out;
  }

  // ---------- search ----------
  var shown = [];   // flat list of actions in display order
  function run(q){
    var terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) { panel.classList.remove('ccc-searching'); results.innerHTML = ''; shown = []; return; }
    panel.classList.add('ccc-searching');
    shown = [];
    var html = '';

    // products
    var prods = [];
    productItems().forEach(function(p){
      var it = p.item;
      var s = score([norm(it.name), norm(p.deptTitle), norm(cleanSub(it.sub)), norm(it.desc), norm(it.price)], terms);
      if (s >= 0) prods.push({ p: p, s: s });
    });
    prods.sort(function(a,b){ return a.s - b.s; });
    if (prods.length) {
      html += '<div class="ccc-s-group">Products · ' + prods.length + '</div>';
      prods.slice(0, 10).forEach(function(r){
        var it = r.p.item, i = shown.length;
        shown.push({ type:'product', p: r.p });
        var fb = it.icon || r.p.deptIcon || '💎';
        var icon = it.img ? '<img src="' + esc(it.img) + '" alt="">' : esc(fb);
        html += '<div class="ccc-s-row" data-i="' + i + '"><div class="ccc-s-icon" data-fb="' + esc(fb) + '">' + icon + '</div><div class="ccc-s-info"><div class="ccc-s-name">' + hl(it.name, terms) + '</div><div class="ccc-s-sub">' + esc(r.p.deptTitle) + (it.sub ? ' · ' + hl(cleanSub(it.sub), terms) : '') + '</div></div><div class="ccc-s-price">' + esc(it.price || '') + '</div></div>';
      });
      if (prods.length > 10) html += '<div class="ccc-s-sub" style="padding:4px 10px;">+ ' + (prods.length - 10) + ' more — refine your search</div>';
    }

    // gem library
    var gems = [];
    gemItems().forEach(function(g){
      var s = score([norm(g.name), norm(g.info.color), norm(g.where.join(' ')), norm(g.info.history), norm(g.info.spiritual), norm(g.info.astro)], terms);
      if (s >= 0) gems.push({ g: g, s: s });
    });
    gems.sort(function(a,b){ return a.s - b.s; });
    if (gems.length) {
      html += '<div class="ccc-s-group">Gem Library · ' + gems.length + '</div>';
      gems.slice(0, 8).forEach(function(r){
        var i = shown.length; shown.push({ type:'gem', g: r.g });
        var slug = r.g.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
        html += '<div class="ccc-s-row" data-i="' + i + '"><div class="ccc-s-icon" data-fb="' + esc(r.g.info.icon || '💎') + '"><img src="posters/' + slug + '.jpg" alt=""></div><div class="ccc-s-info"><div class="ccc-s-name">' + hl(r.g.name, terms) + '</div><div class="ccc-s-sub">' + esc(r.g.info.color || '') + (r.g.where.length ? ' · ' + esc(r.g.where.slice(0,3).join(', ')) : '') + '</div></div></div>';
      });
    }

    // sourcing countries
    var cs = [];
    countryItems().forEach(function(c){
      var s = score([norm(c.s.name), norm(c.s.country), norm(c.s.gems.join(' ')), norm(c.s.dealer)], terms);
      if (s >= 0) cs.push({ c: c, s: s });
    });
    cs.sort(function(a,b){ return a.s - b.s; });
    if (cs.length) {
      html += '<div class="ccc-s-group">Where We Source · ' + cs.length + '</div>';
      cs.slice(0, 6).forEach(function(r){
        var i = shown.length; shown.push({ type:'country', c: r.c });
        html += '<div class="ccc-s-row" data-i="' + i + '"><div class="ccc-s-icon">' + esc(r.c.s.flag) + '</div><div class="ccc-s-info"><div class="ccc-s-name">' + hl(r.c.s.name, terms) + '</div><div class="ccc-s-sub">' + hl(r.c.s.gems.join(', '), terms) + '</div></div></div>';
      });
    }

    // pages
    var pgs = pageItems().filter(function(p){ return score([norm(p.label)], terms) >= 0; });
    if (pgs.length) {
      html += '<div class="ccc-s-group">Pages</div>';
      pgs.forEach(function(p){
        var i = shown.length; shown.push({ type:'page', p: p });
        html += '<div class="ccc-s-row" data-i="' + i + '"><div class="ccc-s-icon">🔗</div><div class="ccc-s-info"><div class="ccc-s-name">' + hl(p.label, terms) + '</div></div></div>';
      });
    }

    if (!shown.length) html = '<div class="ccc-s-empty">No matches for “' + esc(q) + '”.<br>Try a gem name like <b>sapphire</b>, a type like <b>rough</b>, or a country.</div>';
    results.innerHTML = html;
    setActive(0);
  }

  // ---------- keyboard / selection ----------
  var active = 0;
  function setActive(n){
    var rows = results.querySelectorAll('.ccc-s-row');
    if (!rows.length) { active = 0; return; }
    active = Math.max(0, Math.min(rows.length - 1, n));
    rows.forEach(function(r, i){ r.classList.toggle('ccc-s-on', i === active); });
    var el = rows[active]; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }
  function closeMenu(){ if (typeof closeStoreMenu === 'function') closeStoreMenu(); }
  function go(i){
    var a = shown[i]; if (!a) return;
    if (a.type === 'product') {
      closeMenu();
      if (typeof openProductModal === 'function') { openProductModal(a.p.item); }
      else if (typeof openStorePage === 'function') { openStorePage(a.p.dept); }
    } else if (a.type === 'gem') {
      closeMenu();
      if (window.cccOpenGem) window.cccOpenGem(a.g.name);
    } else if (a.type === 'country') {
      closeMenu();
      if (window.cccFly) window.cccFly(a.c.idx);
    } else if (a.type === 'page') {
      closeMenu();
      setTimeout(function(){ try { a.p.el.click(); } catch(e){} }, 60);
    }
  }
  // if an image is missing, fall back to the emoji
  results.addEventListener('error', function(e){
    var im = e.target;
    if (im && im.tagName === 'IMG' && im.parentNode) { im.parentNode.textContent = im.parentNode.getAttribute('data-fb') || '💎'; }
  }, true);
  results.addEventListener('click', function(e){
    var row = e.target.closest ? e.target.closest('.ccc-s-row') : null;
    if (row) go(parseInt(row.getAttribute('data-i'), 10));
  });
  var timer;
  input.addEventListener('input', function(){ sync(); clearTimeout(timer); timer = setTimeout(function(){ run(input.value); }, 80); });
  input.addEventListener('keydown', function(e){
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown.length) go(active); }
    else if (e.key === 'Escape' && input.value) { e.stopPropagation(); input.value = ''; run(''); }
  });
  clearBtn.addEventListener('click', function(){ input.value = ''; run(''); input.focus(); });

  // reset when the menu closes, focus when it opens (desktop only)
  var wasOpen = false;
  new MutationObserver(function(){
    var open = panel.classList.contains('open');
    if (open && !wasOpen) {
      sync();
      if (!panel.classList.contains('ccc-searching')) input.value = '';
      if (window.matchMedia && !window.matchMedia('(pointer:coarse)').matches) setTimeout(function(){ input.focus(); }, 350);
    } else if (!open && wasOpen) {
      input.value = ''; run('');
    }
    wasOpen = open;
  }).observe(panel, { attributes: true, attributeFilter: ['class'] });
})();
