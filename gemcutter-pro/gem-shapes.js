/* ============================================================
   GemCutter Pro — More shapes (gem-shapes.js)
   Marquise, Pear, Heart, Triangle, Radiant (+ quick presets menu)
   Loaded AFTER gem-handles.js / gem-styles.js.
   Each outline is a closed polygon; from it we get
     rad(phi)  = distance from the centre to the outline along phi  (drawing)
     sup(phi)  = distance from the centre to the flat edge whose normal points along phi
                 (what a cutting plane needs, so the girdle facets really touch the outline)
   ============================================================ */
(function () {
  'use strict';
  var TAU = 2 * Math.PI, NA = 720, SH = {}, ORDER = [];

  /* ---------- outline -> radial + support tables ---------- */
  function build(id, label, sym, pts) {
    // move the centre of the outline to the origin (area centroid)
    var A = 0, cx = 0, cz = 0, i, n = pts.length;
    for (i = 0; i < n; i++) {
      var p = pts[i], q = pts[(i + 1) % n], c = p[0] * q[1] - q[0] * p[1];
      A += c; cx += (p[0] + q[0]) * c; cz += (p[1] + q[1]) * c;
    }
    cx /= 3 * A; cz /= 3 * A;
    pts = pts.map(function (p) { return [p[0] - cx, p[1] - cz]; });
    var rad = new Array(NA), sup = new Array(NA), k, j;
    for (k = 0; k < NA; k++) {
      var phi = k * TAU / NA, dx = Math.cos(phi), dz = Math.sin(phi), best = 0, s = -1e9;
      for (j = 0; j < n; j++) {
        var a = pts[j], b = pts[(j + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], den = dx * ez - dz * ex;
        if (Math.abs(den) > 1e-12) {
          var t = (a[0] * ez - a[1] * ex) / den, u = (a[0] * dz - a[1] * dx) / den;
          if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9 && t > best) best = t;
        }
        var d = a[0] * dx + a[1] * dz; if (d > s) s = d;
      }
      rad[k] = best || 1; sup[k] = s;
    }
    function look(tab, phi) {
      var x = (((phi % TAU) + TAU) % TAU) / TAU * NA, i0 = Math.floor(x) % NA, i1 = (i0 + 1) % NA, f = x - Math.floor(x);
      return tab[i0] * (1 - f) + tab[i1] * f;
    }
    SH[id] = { id: id, label: label, sym: sym, rad: function (p) { return look(rad, p); }, sup: function (p) { return look(sup, p); } };
    ORDER.push(id);
  }
  function samplePoly(v, per, sag) {          // straight or slightly bulged edges between vertices
    var out = [];
    for (var i = 0; i < v.length; i++) {
      var a = v[i], b = v[(i + 1) % v.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, m = Math.hypot(mx, mz) || 1;
      for (var s = 0; s < per; s++) {
        var f = s / per, bu = (sag || 0) * 4 * f * (1 - f);
        out.push([a[0] + (b[0] - a[0]) * f + mx / m * bu, a[1] + (b[1] - a[1]) * f + mz / m * bu]);
      }
    }
    return out;
  }

  (function outlines() {
    var i, t, pts;
    // Marquise: two circular arcs meeting at points (long axis = index 1 / 49)
    function lens(a, b) {
      var Rc = (a * a + b * b) / (2 * b), d = Rc - b, o = [];
      for (var i = 0; i < 720; i++) {
        var ph = i * TAU / 720, s = Math.sin(ph), c = Math.cos(ph), sa = Math.abs(s), r = -d * sa + Math.sqrt(d * d * sa * sa - d * d + Rc * Rc);
        o.push([r * c, r * s]);
      }
      return o;
    }
    build('marquise', 'Marquise', 'd2', lens(1.4, 0.62));
    build('eye', 'Eye', 'd2', lens(1.0, 0.708));
    build('eyev', 'Eye (points at 25/73)', 'd2', lens(1.0, 0.708).map(function (q) { return [q[1], q[0]]; }));
    // Pear: teardrop, point toward index 1
    pts = [];
    for (i = 0; i < 360; i++) { t = i * Math.PI / 360; pts.push([1.25 * Math.cos(t), 0.95 * Math.sin(t) * Math.sin(t / 2)]); }
    for (i = 360; i > 0; i--) { t = i * Math.PI / 360; pts.push([1.25 * Math.cos(t), -0.95 * Math.sin(t) * Math.sin(t / 2)]); }
    build('pear', 'Pear', 'd1', pts);
    // Heart: point toward index 1
    pts = [];
    for (i = 0; i < 720; i++) {
      t = i * TAU / 720;
      var u = 16 * Math.pow(Math.sin(t), 3), v = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      pts.push([-v / 13.5, u / 13.5]);
    }
    build('heart', 'Heart', 'd1', pts);
    // Triangle (trillion): corner at index 1, slightly curved sides
    var tv = [];
    for (i = 0; i < 3; i++) tv.push([1.3 * Math.cos(i * TAU / 3), 1.3 * Math.sin(i * TAU / 3)]);
    build('triangle', 'Triangle', 'd3', samplePoly(tv, 120, 0.11));
    // Radiant: rectangle with cut corners (brilliant faceted)
    var L = 1.12, W = 0.9, C = 0.34;
    build('radiant', 'Radiant', 'd2', samplePoly([[L, -(W - C)], [L, W - C], [L - C, W], [-(L - C), W], [-L, W - C], [-L, -(W - C)], [-(L - C), -W], [L - C, -W]], 120, 0));
  })();

  var SET = {}; ORDER.forEach(function (k) { SET[k] = true; });
  window.GemShapes = { has: function (s) { return !!SH[s]; }, support: function (p) { return SH[gemShape].sup(p); }, radial: function (p) { return SH[gemShape].rad(p); }, list: ORDER, spec: SH };

  /* ---------- hook the outline drawing ---------- */
  var _gp = window.girdlePoint;
  window.girdlePoint = function (phi, r, CX, CY, R) {
    if (typeof gemShape !== 'undefined' && SH[gemShape]) {
      var d = SH[gemShape].rad(phi);
      return [CX + Math.cos(phi) * d * r * R, CY + Math.sin(phi) * d * r * R];
    }
    return _gp.apply(this, arguments);
  };

  /* ---------- shape buttons ---------- */
  var EXTRA = ['marquise', 'eye', 'eyev', 'pear', 'heart', 'triangle', 'radiant'];
  window.setShape = function (s) {
    gemShape = s;
    gemRatio = (s === 'oval') ? 1.3 : 1.0;
    ['Round', 'Oval', 'Cushion', 'Square', 'Emerald'].forEach(function (n) {
      var el = document.getElementById('btn' + n); if (el) el.classList.toggle('active', s === n.toLowerCase());
    });
    var more = document.getElementById('shapeMore');
    if (more) { more.value = SH[s] ? s : ''; more.classList.toggle('active', !!SH[s]); }
    render(); renderOrtho(view === 'crown');
    if (view === '3d') _t3RebuildGem();
    updatePresetPanel();
  };

  /* ---------- index sets (symmetry orbits) ---------- */
  function pos(sym, a, out) {
    function add(p) { out.push((((p - 1) % 96) + 96) % 96 + 1); }
    if (sym === 'd2') { add(1 + a); add(1 - a); add(49 + a); add(49 - a); }
    else if (sym === 'd1') { add(1 + a); add(1 - a); }
    else { for (var k = 0; k < 3; k++) { add(1 + 32 * k + a); add(1 + 32 * k - a); } }
  }
  function span(sym) { return sym === 'd2' ? 24 : sym === 'd1' ? 48 : 16; }
  function set(sym, fr) {
    var out = [], seen = {}, res = [];
    fr.forEach(function (f) { pos(sym, Math.round(f * span(sym)), out); });
    out.forEach(function (i) { if (!seen[i]) { seen[i] = 1; res.push(i); } });
    return res.sort(function (x, y) { return x - y; });
  }

  /* ---------- layouts ---------- */
  var DEFAULT = { C1: 34, C2: 29, C3: 25, S1: 21, UG: 42, P: [41, 43, 45, 47, 49] };
  function ang(g, type) { return g ? (typeof GemRandomizer !== 'undefined' && GemRandomizer.gemCrownAngle ? GemRandomizer.gemCrownAngle(g, type) : DEFAULT[type]) : DEFAULT[type]; }
  function pavA(g, k) {
    var m = g ? g[3] : 41, b = g ? g[4] : 43;
    return [[m], [m, b], [m, b, b + 1], [m, m + 1, b, b + 1], [m, m + 1, b, b + 1, b + 2]][Math.min(5, Math.max(1, k)) - 1];
  }
  var KIND = {
    brilliant: {
      name: 'Brilliant', sub: 'mains, stars, breaks',
      crown: { C1: [0, .25, .5, .75, 1], C2: [.125, .375, .625, .875], S1: [0, .5, 1], UG: [.125, .375, .625, .875] },
      gird: [0, .125, .25, .375, .5, .625, .75, .875, 1],
      pav: [[0, .5, 1], [.25, .75], [.125, .375, .625, .875]]
    },
    step: {
      name: 'Step Cut', sub: '3 rows each side',
      crown: { UG: [0, .25, .5, .75, 1], C1: [0, .25, .5, .75, 1], C2: [0, .25, .5, .75, 1] },
      gird: [0, .25, .5, .75, 1],
      pav: [[0, .25, .5, .75, 1], [0, .25, .5, .75, 1], [0, .25, .5, .75, 1]]
    },
    fancy: {
      name: 'Fancy Brilliant', sub: 'extra row of facets',
      crown: { C1: [0, .25, .5, .75, 1], C2: [.125, .375, .625, .875], C3: [0, .25, .5, .75, 1], S1: [.125, .375, .625, .875], UG: [0, .125, .25, .375, .5, .625, .75, .875, 1] },
      gird: [0, .125, .25, .375, .5, .625, .75, .875, 1],
      pav: [[0, .5, 1], [.25, .75], [.125, .375, .625, .875], [0, .25, .5, .75, 1]]
    }
  };
  function layout(shape, kindId, gem) {
    var sym = SH[shape].sym, K = KIND[kindId], list = [{ type: 'T', angle: 0, indexes: [1], note: 'Table' }];
    var crownA = { UG: 42, C1: 34, C2: 29, C3: 25, S1: 21 };
    Object.keys(K.crown).forEach(function (t) {
      list.push({ type: t, angle: gem ? ang(gem, t) : crownA[t], indexes: set(sym, K.crown[t]), note: 'Crown ' + t });
    });
    list.push({ type: 'G1', angle: 90, indexes: set(sym, K.gird), note: 'Girdle' });
    var pa = pavA(gem, K.pav.length);
    K.pav.forEach(function (fr, i) {
      list.push({ type: 'P' + (i + 1), angle: pa[i], indexes: set(sym, fr), note: 'Pavilion P' + (i + 1) });
    });
    return list;
  }

  /* ---------- presets ---------- */
  EXTRA.forEach(function (sh) {
    ['brilliant', 'step', 'fancy'].forEach(function (kd) {
      var key = sh + '_' + kd;
      PRESETS[key] = layout(sh, kd, null);
      PRESET_NAMES[key] = SH[sh].label + ' ' + KIND[kd].name;
    });
    SHAPE_PRESETS[sh] = ['brilliant', 'step', 'fancy'].map(function (kd) { return { k: sh + '_' + kd, sub: KIND[kd].sub }; });
  });

  /* ---------- drop girdle indexes that make no facet (the outline's curve covers them) ---------- */
  function prune() {
    try {
      for (var n = 0; n < 6; n++) {
        var gc = GemFlow.girdleCheck(GemSolid.faces());
        if (!gc.missing || !gc.missing.length) break;
        var g = steps.filter(function (x) { return x.type === 'G1'; })[0]; if (!g) break;
        var keep = g.indexes.filter(function (i) { return gc.missing.indexOf(i) < 0; });
        if (keep.length < 3) break;
        g.indexes = keep; rebuildFacets();
      }
      renderStepList(); render();
    } catch (e) { }
  }
  var _lp = window.loadPreset;
  window.loadPreset = function (k) {
    _lp.apply(this, arguments);
    if (SH[gemShape] && /_(brilliant|step|fancy)$/.test(k)) { prune(); toast('Loaded: ' + PRESET_NAMES[k] + ' — ' + steps.length + ' steps · ' + facets.length + ' facets'); }
  };

  /* ---------- toolbar: more-shapes menu + quick presets ---------- */
  function css(el) {
    el.style.cssText = 'background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:6px 8px;font-size:12px;font-family:inherit;outline:none;cursor:pointer;margin-left:6px;';
  }
  function ui() {
    var anchor = document.getElementById('btnEmerald') || document.getElementById('btnSquare');
    if (!anchor || document.getElementById('shapeMore')) return;
    var host = anchor.parentNode;
    var more = document.createElement('select'); more.id = 'shapeMore'; css(more); more.title = 'More shapes';
    more.innerHTML = '<option value="">More shapes…</option>' + EXTRA.map(function (k) { return '<option value="' + k + '">' + SH[k].label + '</option>'; }).join('');
    more.onchange = function () { if (more.value) setShape(more.value); };
    host.parentNode.insertBefore(more, host.nextSibling);
    var qp = document.createElement('select'); qp.id = 'presetQuick'; css(qp); qp.title = 'Preset designs for this shape';
    qp.onchange = function () { if (qp.value) { loadPreset(qp.value); qp.value = ''; } };
    more.parentNode.insertBefore(qp, more.nextSibling);
    fillQuick();
  }
  function fillQuick() {
    var qp = document.getElementById('presetQuick'); if (!qp) return;
    var list = (SHAPE_PRESETS[gemShape] || SHAPE_PRESETS.round || []);
    qp.innerHTML = '<option value="">Presets…</option>' + list.map(function (o) { return '<option value="' + o.k + '">' + PRESET_NAMES[o.k] + '</option>'; }).join('');
  }
  var _upp = window.updatePresetPanel;
  window.updatePresetPanel = function () { _upp(); fillQuick(); };

  /* ---------- shape-aware Auto Design / Style Library ---------- */
  function shaped() { return typeof gemShape !== 'undefined' && (SH[gemShape] || gemShape === 'emerald'); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function auto(why) {
    var sh = gemShape, gname = document.getElementById('grGem') ? document.getElementById('grGem').value : '';
    var gem = (gname && GemRandomizer.gemByName) ? GemRandomizer.gemByName(gname) : null;
    var list;
    if (sh === 'emerald') {
      var rows = 3 + rnd(3), idx = [1, 13, 25, 37, 49, 61, 73, 85], types = ['UG', 'C1', 'C2', 'C3', 'S1'].slice(0, rows), ct = [44, 38, 32, 26, 20];
      list = [{ type: 'T', angle: 0, indexes: [1], note: 'Table' }];
      types.forEach(function (t, i) { list.push({ type: t, angle: gem ? Math.max(14, ang(gem, t) - (t === 'C3' ? 0 : 0)) : ct[i], indexes: idx.slice(), note: 'Crown step ' + (i + 1) }); });
      list.push({ type: 'G1', angle: 90, indexes: idx.slice(), note: 'Girdle' });
      var pa = gem ? pavA(gem, Math.min(5, rows)) : [40, 43, 46, 49, 52].slice(0, rows);
      for (var i = 0; i < rows; i++) list.push({ type: 'P' + (i + 1), angle: pa[Math.min(i, pa.length - 1)] + (gem && i >= pa.length ? i - pa.length + 1 : 0), indexes: idx.slice(), note: 'Pavilion step ' + (rows - i) });
    } else {
      var kd = ['brilliant', 'step', 'fancy'][rnd(3)];
      list = layout(sh, kd, gem);
    }
    GemRandomizer.apply(list);
    if (SH[sh]) prune();
    if (GemRandomizer.setGem) GemRandomizer.setGem(gem);
    var nm = document.getElementById('dname'); if (nm) nm.value = (gem ? gem[0].split(' (')[0] + ' ' : '') + (SH[sh] ? SH[sh].label : 'Emerald') + ' #' + (100000 + rnd(900000));
    var info = document.getElementById(why === 'style' ? 'gsInfo' : 'grInfo');
    if (info) info.innerHTML = '✓ ' + (SH[sh] ? SH[sh].label : 'Emerald') + ' layout · ' + facets.length + ' facets' + (gem ? '<br>' + gem[0] + ' angles' : '');
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#grGo,#gsGo,#gsRnd') : null;
    if (!t || !shaped()) return;
    e.stopImmediatePropagation(); e.preventDefault();
    auto(t.id === 'grGo' ? 'auto' : 'style');
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
  window.GemShapesLayout = layout;
})();
