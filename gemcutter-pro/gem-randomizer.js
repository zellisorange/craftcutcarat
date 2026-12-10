/* ============================================================
   GemCutter Pro — "Create New Design" auto generator (v2)
   Loaded AFTER the main script. Uses the tool's own globals:
   steps, stepIdCounter, wheelSize, rebuildFacets, renderStepList,
   render, toast, hiddenGroups, selStep.

   WHAT IT MAKES
   - Any fold that divides the wheel (96: 3,4,6,8,12,16,24 / 64: 4,8,16)
   - Crown with 2 to 5 tiers   (C1 C2 C3 S1 UG)
   - Pavilion with 2 to 5 tiers (P1 P2 P3 P4 P5)
   - Random style per half: brilliant, step, hybrid, spiral, deep
   - Random angles, random mirror-pair offsets, optional 2nd girdle row

   WHY THE MATH IS "PERFECT"
   Every tier is a symmetric set of wheel positions:
     main = S/2 + k*S      star = k*S      pair = S/2 +/- d
   (S = wheel / fold). Every set repeats n times round the wheel and
   mirrors across it, so the stone has true n-fold dihedral symmetry.
   Wheel position 0 is written as 96 (or 64) like a real index gear.
   Same seed + same settings = the same design every time.
   ============================================================ */
(function () {
  'use strict';

  function W() { return (typeof wheelSize === 'number') ? wheelSize : 96; }
  var previous = null;

  /* ---------- seeded random (mulberry32) ---------- */
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function rint(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function angleIn(rng, lo, hi) {            // 0.5 degree steps
    var n = Math.round((hi - lo) / 0.5);
    return lo + 0.5 * Math.floor(rng() * (n + 1));
  }
  function shuffle(rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- valid folds for this wheel ---------- */
  function validFolds() {
    var w = W(), out = [];
    for (var n = 3; n <= w / 4; n++) {
      var S = w / n;
      if (w % n === 0 && S % 2 === 0 && S >= 4) out.push(n);
    }
    return out;
  }

  /* ---------- index helpers ---------- */
  function toIdx(p) {
    var w = W();
    return ((((p - 1) % w) + w) % w) + 1;     // position 0 -> 96 (or 64)
  }
  function ring(n, offsets) {
    var S = W() / n, seen = {}, out = [];
    for (var k = 0; k < n; k++) {
      for (var o = 0; o < offsets.length; o++) {
        var idx = toIdx(offsets[o] + k * S);
        if (!seen[idx]) { seen[idx] = true; out.push(idx); }
      }
    }
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  /* ---------- tier layouts (all mirror-symmetric) ---------- */
  function layoutFor(rng, n, kind) {
    var S = W() / n, M = S / 2, d, offs, label;
    if (kind === 'main') { offs = [M]; label = 'mains'; }
    else if (kind === 'star') { offs = [0]; label = 'stars'; }
    else if (kind === 'both') { offs = [0, M]; label = 'mains + stars'; }
    else {
      d = rint(rng, 1, Math.max(1, M - 1));
      if (kind === 'triple') { offs = [M, d, -d]; label = 'mains + pair ±' + d; }
      else { offs = [M + d, M - d]; label = 'pairs ±' + d + ' off mains'; }
    }
    return { offsets: offs, label: label, indexes: ring(n, offs) };
  }
  function freshLayout(rng, n, kinds, usedKeys) {
    var lay;
    for (var t = 0; t < 14; t++) {
      lay = layoutFor(rng, n, pick(rng, kinds));
      if (!usedKeys[lay.indexes.join(',')]) break;
    }
    usedKeys[lay.indexes.join(',')] = true;
    return lay;
  }

  /* ---------- crown / pavilion angle ranges ---------- */
  var CROWN_RANGES = {
    brilliant: { C1: [32, 40], C2: [22, 30], C3: [14, 22], S1: [18, 26], UG: [42, 52] },
    step:      { C1: [28, 36], C2: [22, 28], C3: [16, 22], S1: [12, 18], UG: [48, 58] }
  };
  var CROWN_KINDS = {
    C1: ['main'], C2: ['star', 'both', 'pair'], C3: ['pair', 'both', 'triple'],
    S1: ['star'], UG: ['pair']
  };
  var CROWN_ORDER = ['C1', 'C2', 'C3', 'S1', 'UG'];
  var PAV_KINDS = [
    ['main'], ['star', 'pair'], ['pair', 'both', 'triple'],
    ['pair', 'triple', 'both', 'star'], ['pair', 'triple', 'both']
  ];

  function distinctAngle(list, a) {          // keep rows at least 1 degree apart
    var tries = 0;
    function clash() { return list.some(function (r) { return Math.abs(r.angle - a) < 1; }); }
    while (clash() && tries < 40) { a += 1; tries++; }
    return a;
  }

  /* ---------- the design builder ---------- */
  function buildDesign(n, seed, wantCrown, wantPav) {
    var rng = makeRng(seed);
    var cStyle = pick(rng, ['brilliant', 'step', 'hybrid']);
    var pStyle = pick(rng, ['brilliant', 'step', 'spiral', 'deep']);
    var cCount = wantCrown || pick(rng, [2, 3, 3, 4, 4, 5]);
    var pCount = wantPav || pick(rng, [2, 3, 3, 4, 4, 5]);

    // ---- crown ----
    var cTypes = ['C1'].concat(shuffle(rng, ['C2', 'C3', 'S1', 'UG']).slice(0, cCount - 1));
    cTypes.sort(function (a, b) { return CROWN_ORDER.indexOf(a) - CROWN_ORDER.indexOf(b); });
    var usedC = {}, crown = [];
    cTypes.forEach(function (type) {
      var st = (cStyle === 'hybrid') ? pick(rng, ['brilliant', 'step']) : cStyle;
      var rg = CROWN_RANGES[st][type];
      var lay = freshLayout(rng, n, CROWN_KINDS[type], usedC);
      var row = {
        type: type, angle: angleIn(rng, rg[0], rg[1]), indexes: lay.indexes,
        note: 'Crown ' + type + ' — ' + lay.indexes.length + ' (' + lay.label + ')'
      };
      row.angle = distinctAngle(crown, row.angle);
      crown.push(row);
    });

    // ---- pavilion ----
    var usedP = {}, pav = [], prev = 0;
    for (var i = 0; i < pCount; i++) {
      var lay2 = freshLayout(rng, n, PAV_KINDS[i], usedP);
      var a;
      if (pStyle === 'brilliant') a = (i === 0) ? angleIn(rng, 40, 45) : angleIn(rng, 37, 48);
      else if (pStyle === 'deep') a = (i === 0) ? angleIn(rng, 44, 48) : angleIn(rng, 42, 50);
      else if (pStyle === 'step') a = (i === 0) ? angleIn(rng, 36, 42) : Math.min(62, prev + rint(rng, 3, 6));
      else a = (i === 0) ? angleIn(rng, 41, 44) : Math.min(58, prev + rint(rng, 2, 4)); // spiral
      a = distinctAngle(pav, a);
      prev = a;
      pav.push({
        type: 'P' + (i + 1), angle: a, indexes: lay2.indexes,
        note: 'Pavilion P' + (i + 1) + ' — ' + lay2.indexes.length + ' (' + lay2.label + ')'
      });
    }

    // ---- girdle ----
    var ug = crown.filter(function (r) { return r.type === 'UG'; })[0];
    var gIdx = ug ? ug.indexes : layoutFor(rng, n, 'pair').indexes;
    var girdle = [{ type: 'G1', angle: 90, indexes: gIdx, note: 'Girdle — ' + gIdx.length }];
    if (rng() < 0.25) {
      var g2 = layoutFor(rng, n, pick(rng, ['both', 'main', 'star']));
      if (g2.indexes.join(',') !== gIdx.join(',')) {
        girdle.push({ type: 'G2', angle: 90, indexes: g2.indexes, note: 'Girdle break — ' + g2.indexes.length });
      }
    }

    // ---- keep the facet count sensible for a human to cut ----
    var budget = Math.min(260, 20 * n);
    function total() {
      var t = 1;
      [crown, girdle, pav].forEach(function (g) { g.forEach(function (r) { t += r.indexes.length; }); });
      return t;
    }
    var flip = false;
    while (total() > budget) {
      var arr = flip ? crown : pav;
      if (arr.length > 2) arr.pop();
      else if ((flip ? pav : crown).length > 2) (flip ? pav : crown).pop();
      else if (girdle.length > 1) girdle.pop();
      else break;
      flip = !flip;
    }

    var list = [{ type: 'T', angle: 0, indexes: [1], note: 'Table' }]
      .concat(crown, girdle, pav);
    return {
      list: list,
      info: { n: n, cStyle: cStyle, pStyle: pStyle, crownRows: crown.length, pavRows: pav.length, facets: total() }
    };
  }

  /* ---------- apply to the tool ---------- */
  function say(msg) { if (typeof toast === 'function') toast(msg); }

  function applyDesign(list) {
    previous = JSON.stringify(steps);
    steps.length = 0;
    list.forEach(function (s) {
      steps.push({
        type: s.type, angle: s.angle, indexes: s.indexes.slice(), note: s.note,
        id: (typeof stepIdCounter === 'number') ? stepIdCounter++ : Date.now() + Math.random()
      });
    });
    if (typeof hiddenGroups !== 'undefined' && hiddenGroups.clear) hiddenGroups.clear();
    if (typeof selStep !== 'undefined') selStep = -1;
    rebuildFacets(); renderStepList(); render();
  }

  function undo() {
    if (!previous) { say('Nothing to undo'); return; }
    var old = JSON.parse(previous);
    steps.length = 0;
    old.forEach(function (s) { steps.push(s); });
    previous = null;
    rebuildFacets(); renderStepList(); render();
    say('Previous design restored');
  }

  function refreshFolds() {
    var sel = document.getElementById('grFold');
    if (!sel) return;
    var keep = sel.value, html = '<option value="any">Any fold</option>';
    validFolds().forEach(function (f) { html += '<option value="' + f + '">' + f + '-fold</option>'; });
    sel.innerHTML = html;
    sel.value = keep;
    if (sel.value !== keep) sel.value = 'any';
  }

  function randomize() {
    refreshFolds();
    var folds = validFolds();
    var seedBox = document.getElementById('grSeed');
    var seed = parseInt(seedBox.value, 10);
    if (isNaN(seed)) seed = Math.floor(Math.random() * 900000) + 100000;

    var foldSel = document.getElementById('grFold').value;
    var n = (foldSel === 'any') ? folds[Math.floor(makeRng(seed + 7)() * folds.length)] : parseInt(foldSel, 10);
    var wantCrown = parseInt(document.getElementById('grCrown').value, 10) || 0;
    var wantPav = parseInt(document.getElementById('grPav').value, 10) || 0;

    var res = buildDesign(n, seed, wantCrown, wantPav);
    applyDesign(res.list);

    var i = res.info;
    var nameBox = document.getElementById('dname');
    if (nameBox) nameBox.value = 'Random ' + i.n + '-fold #' + seed;
    seedBox.value = '';
    seedBox.placeholder = '#' + seed;
    document.getElementById('grInfo').innerHTML =
      '<b>' + i.n + '-fold</b> · crown ' + i.crownRows + ' tiers (' + i.cStyle + ') · pavilion ' +
      i.pavRows + ' tiers (' + i.pStyle + ')<br>' + i.facets + ' facets · seed ' + seed;
    say('🎲 New ' + i.n + '-fold design · ' + i.facets + ' facets · seed ' + seed);
  }

  /* ---------- the panel (top of the right-hand column) ---------- */
  function buildPanel() {
    if (document.getElementById('grGo')) return;
    var col = document.querySelector('.rpanel');
    if (!col) return;
    var fieldCss = 'width:100%;background:var(--bg);color:var(--text);border:1px solid var(--border);' +
                   'border-radius:5px;padding:4px 6px;font-size:11px;font-family:inherit;outline:none;';
    var rows = '<option value="0">Any</option><option value="2">2 tiers</option><option value="3">3 tiers</option>' +
               '<option value="4">4 tiers</option><option value="5">5 tiers</option>';

    var sect = document.createElement('div');
    sect.className = 'rsect';
    sect.innerHTML =
      '<div class="rlabel">Auto Design — new gem from scratch</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:7px">' +
        '<div class="ai-field"><label>Symmetry</label><select id="grFold" style="' + fieldCss + '"></select></div>' +
        '<div class="ai-field"><label>Seed (optional)</label><input id="grSeed" placeholder="blank = new" style="' + fieldCss + 'text-align:center"></div>' +
        '<div class="ai-field"><label>Crown tiers</label><select id="grCrown" style="' + fieldCss + '">' + rows + '</select></div>' +
        '<div class="ai-field"><label>Pavilion tiers</label><select id="grPav" style="' + fieldCss + '">' + rows + '</select></div>' +
      '</div>' +
      '<div style="display:flex;gap:6px">' +
        '<button id="grGo" style="flex:1;padding:9px;border-radius:6px;border:none;background:linear-gradient(135deg,var(--accent),#e8a820);color:#000;font-size:13px;font-weight:800;cursor:pointer;">🎲 Create New Design</button>' +
        '<button id="grUndo" class="btn" title="Put back the previous design">↩ Undo</button>' +
      '</div>' +
      '<div id="grInfo" style="font-size:10px;color:var(--muted);margin-top:6px;min-height:26px;line-height:1.5"></div>';
    col.insertBefore(sect, col.firstChild);

    refreshFolds();
    document.getElementById('grFold').addEventListener('mousedown', refreshFolds);
    document.getElementById('grGo').addEventListener('click', randomize);
    document.getElementById('grUndo').addEventListener('click', undo);
  }

  // the old "Generate Design" button with an empty prompt called a dead function
  window.aiGen = function () { randomize(); };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildPanel);
  else buildPanel();

  window.GemRandomizer = {
    make: function (n, seed, crownTiers, pavTiers) {
      var s = seed || Math.floor(Math.random() * 900000) + 100000;
      applyDesign(buildDesign(n, s, crownTiers || 0, pavTiers || 0).list);
    },
    folds: validFolds,
    undo: undo
  };
})();
