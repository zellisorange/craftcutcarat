/* ============================================================
   GemCutter Pro — Style Library (gem-styles.js)
   Loaded AFTER gem-randomizer.js and gem-print.js.

   Adds a "Style Library" box to the right panel:
     Crown style / Pavilion style / Twist / Build From Styles
   It uses the Gemstone and Symmetry (fold) boxes of the Auto Design box.
   ============================================================ */
(function () {
  'use strict';

  var R = window.GemRandomizer;
  if (!R || !R.apply) { console.warn('gem-styles: randomizer exposures missing'); return; }

  function W() { return (typeof wheelSize === 'number') ? wheelSize : 96; }
  function toIdx(p) { var w = W(); return ((((p - 1) % w) + w) % w) + 1; }

  function mkCtx(n, tw) {
    var S = W() / n, rd = Math.round;
    return {
      n: n, S: S, M: S / 2,
      q: Math.max(1, rd(S / 4)), t: Math.max(1, rd(S / 3)), e: Math.max(1, rd(S / 6)), h: Math.max(1, rd(S / 8)),
      u: Math.max(1, rd(S / 12)) * tw
    };
  }
  function ring(c, offs) {
    var seen = {}, out = [];
    for (var k = 0; k < c.n; k++) offs.forEach(function (o) {
      var i = toIdx(Math.round(o) + k * c.S);
      if (!seen[i]) { seen[i] = 1; out.push(i); }
    });
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  var CROWN = [
    { id: 'c-brilliant', name: 'Classic Brilliant', desc: 'bezels, stars, upper girdle pairs',
      f: function (c) { return { C1: [c.M], S1: [0], UG: [c.M + c.q, c.M - c.q] }; } },
    { id: 'c-brilliant2', name: 'Brilliant + Bezel Ring', desc: 'extra row of bezels under the stars',
      f: function (c) { return { C1: [c.M], C2: [0, c.M], S1: [0], UG: [c.M + c.q, c.M - c.q] }; } },
    { id: 'c-step', name: 'Step Cut (3 steps)', desc: 'concentric rows, one angle per step',
      f: function (c) { return { UG: [c.M], C1: [c.M], C3: [c.M] }; } },
    { id: 'c-step4', name: 'Step Cut (4 steps)', desc: 'four stepped rows',
      f: function (c) { return { UG: [c.M], C1: [c.M], C2: [c.M], S1: [c.M] }; } },
    { id: 'c-barion', name: 'Barion Step', desc: 'stepped rows with corner facets',
      f: function (c) { return { UG: [0, c.M], C1: [0, c.M], C3: [0, c.M] }; } },
    { id: 'c-sunburst', name: 'Sunburst', desc: 'kites on and between the fold lines, split rays',
      f: function (c) { return { UG: [c.q, -c.q, c.M + c.q, c.M - c.q], C1: [0, c.M], C2: [c.q, -c.q, c.M + c.q, c.M - c.q] }; } },
    { id: 'c-pinwheel', name: 'Pinwheel', desc: 'blades all leaning one way (turn ↻ / ↺ with Twist)',
      f: function (c) { var d = c.u < 0 ? -1 : 1; return { UG: [d * c.t * 2], C1: [0], C2: [d * c.t] }; } },
    { id: 'c-pinwheel2', name: 'Pinwheel + Stars', desc: 'pinwheel blades around a star',
      f: function (c) { var d = c.u < 0 ? -1 : 1; return { UG: [d * c.t * 2], C1: [0], C2: [d * c.t], S1: [d * c.M] }; } },
    { id: 'c-windmill', name: 'Windmill', desc: 'two blades per fold, turning together',
      f: function (c) { var d = c.u < 0 ? -1 : 1; return { UG: [d * c.t, d * c.t + c.M], C1: [0, c.M], C3: [d * c.e, d * c.e + c.M] }; } },
    { id: 'c-flower', name: 'Flower', desc: 'a petal on every fold line with side petals',
      f: function (c) { return { UG: [c.M], C1: [0], C2: [c.q, -c.q], S1: [c.M] }; } },
    { id: 'c-flower2', name: 'Double Flower', desc: 'big petals + small petals between',
      f: function (c) { return { UG: [c.M + c.q, c.M - c.q], C1: [0, c.M], C2: [c.q, -c.q], C3: [c.M] }; } },
    { id: 'c-honeycomb', name: 'Honeycomb', desc: 'hexagon cells, staggered rows',
      f: function (c) { return { UG: [c.e, -c.e, c.M + c.e, c.M - c.e], C1: [0, c.M], S1: [c.q, -c.q, c.M + c.q, c.M - c.q] }; } },
    { id: 'c-star', name: 'Star', desc: 'sharp star points with deep valleys',
      f: function (c) { return { UG: [c.M + c.h, c.M - c.h], C1: [0], C2: [c.M], S1: [0] }; } },
    { id: 'c-checker', name: 'Checkerboard', desc: 'rows alternate on / off the fold line',
      f: function (c) { return { UG: [0], C1: [c.M], C2: [0], S1: [c.M] }; } },
    { id: 'c-brick', name: 'Brick / Scale', desc: 'staggered pairs like roof tiles',
      f: function (c) { return { UG: [c.q, -c.q], C1: [c.M + c.q, c.M - c.q], C3: [c.q, -c.q] }; } },
    { id: 'c-fan', name: 'Fan', desc: 'one facet widens into three, then five',
      f: function (c) { return { UG: [0, c.h, -c.h, 2 * c.h, -2 * c.h], C1: [0, c.h, -c.h], C2: [0] }; } },
    { id: 'c-chevron', name: 'Chevron', desc: 'V-shaped rows that open outward',
      f: function (c) { return { UG: [c.M + c.q, c.M - c.q, c.q, -c.q], C1: [c.M + c.e, c.M - c.e], S1: [c.M] }; } },
    { id: 'c-rosette', name: 'Rosette', desc: 'dense ring of petals',
      f: function (c) { return { UG: [c.h, -c.h, c.M + c.h, c.M - c.h], C1: [0, c.M], C2: [c.q, -c.q, c.M + c.q, c.M - c.q], S1: [0, c.M] }; } },
    { id: 'c-trillion', name: 'Triangles', desc: 'three kites per fold',
      f: function (c) { return { UG: [c.t / 2, c.t / 2 + c.t, c.t / 2 + 2 * c.t], C1: [0, c.t, 2 * c.t], S1: [c.t / 2 + c.t] }; } },
    { id: 'c-spiral', name: 'Spiral', desc: 'every tier turns a little more (Twist sets how much)',
      f: function (c) { return { UG: [4 * c.u], C1: [0], C2: [c.u], C3: [2 * c.u], S1: [3 * c.u] }; } },
    { id: 'c-tspiral', name: 'Tiered Spiral', desc: 'two arms per fold, each tier turning',
      f: function (c) { return { UG: [3 * c.u, c.M + 3 * c.u], C1: [0, c.M], C2: [c.u, c.M + c.u], S1: [2 * c.u, c.M + 2 * c.u] }; } },
    { id: 'c-dspiral', name: 'Double Spiral', desc: 'one arm turns right, one turns left',
      f: function (c) { return { UG: [c.M + 2 * c.u, c.M - 2 * c.u], C1: [0, c.M], C2: [c.u, c.M - c.u], S1: [0] }; } },
    { id: 'c-whirl', name: 'Whirlpool', desc: 'spiral that gains facets as it grows',
      f: function (c) { return { C1: [0], C2: [0, c.u], C3: [c.u, 2 * c.u], UG: [0, c.u, 2 * c.u] }; } },
    { id: 'c-fol', name: 'Flower of Life', desc: 'rings of overlapping petals — best at 6 or 12-fold',
      f: function (c) { return { S1: [c.e, -c.e], C2: [c.M + c.e, c.M - c.e], C1: [0, c.M], UG: [c.q, -c.q, c.M + c.q, c.M - c.q] }; } },
    { id: 'c-fol2', name: 'Flower of Life (dense)', desc: 'five rings of petals — best at 6 or 12-fold',
      f: function (c) { return { S1: [0], C2: [c.M], C3: [c.e, -c.e, c.M + c.e, c.M - c.e], C1: [0, c.M], UG: [c.q, -c.q, c.M + c.q, c.M - c.q] }; } }
  ];

  var PAV = [
    { id: 'p-brilliant', name: 'Classic Brilliant', desc: 'mains to the culet, breaks beside them',
      f: function (c) { return [[0], [c.M + c.q, c.M - c.q]]; } },
    { id: 'p-brilliant3', name: 'Brilliant + Break Ring', desc: 'mains, breaks and lower girdle',
      f: function (c) { return [[0], [c.M], [c.q, -c.q, c.M + c.q, c.M - c.q]]; } },
    { id: 'p-step', name: 'Step Cut (3 steps)', desc: 'concentric rows to the keel',
      f: function (c) { return [[c.M], [c.M], [c.M]]; } },
    { id: 'p-barion', name: 'Barion Step', desc: 'stepped rows with corners',
      f: function (c) { return [[0, c.M], [0, c.M], [0, c.M]]; } },
    { id: 'p-sunburst', name: 'Sunburst', desc: 'rays split in two toward the girdle',
      f: function (c) { return [[0, c.M], [c.q, -c.q, c.M + c.q, c.M - c.q], [c.h, -c.h, c.M + c.h, c.M - c.h]]; } },
    { id: 'p-pinwheel', name: 'Pinwheel', desc: 'blades leaning one way (Twist turns ↻ / ↺)',
      f: function (c) { var d = c.u < 0 ? -1 : 1; return [[0], [d * c.t], [d * c.t * 2]]; } },
    { id: 'p-pinwheel2', name: 'Pinwheel (4 blades)', desc: 'pinwheel with a fourth ring',
      f: function (c) { var d = c.u < 0 ? -1 : 1; return [[0], [d * c.t], [d * c.t * 2], [d * c.M]]; } },
    { id: 'p-spiral', name: 'Spiral', desc: 'every tier turns a little more',
      f: function (c) { return [[0], [c.u], [2 * c.u], [3 * c.u]]; } },
    { id: 'p-spiral5', name: 'Long Spiral (5 tiers)', desc: 'five tiers winding to the culet',
      f: function (c) { return [[0], [c.u], [2 * c.u], [3 * c.u], [4 * c.u]]; } },
    { id: 'p-tspiral', name: 'Tiered Spiral', desc: 'two arms per fold, tiers turning',
      f: function (c) { return [[0, c.M], [c.u, c.M + c.u], [2 * c.u, c.M + 2 * c.u], [3 * c.u, c.M + 3 * c.u]]; } },
    { id: 'p-cspiral', name: 'Counter-Spiral', desc: 'tiers zig-zag left and right',
      f: function (c) { return [[0], [c.u], [-c.u], [2 * c.u], [-2 * c.u]]; } },
    { id: 'p-dspiral', name: 'Double Spiral', desc: 'one arm turns right, one turns left',
      f: function (c) { return [[0, c.M], [c.u, c.M - c.u], [2 * c.u, c.M - 2 * c.u], [3 * c.u, c.M - 3 * c.u]]; } },
    { id: 'p-whirl', name: 'Whirlpool', desc: 'spiral that gains facets as it grows',
      f: function (c) { return [[0], [0, c.u], [0, c.u, 2 * c.u], [0, c.u, 2 * c.u, 3 * c.u]]; } },
    { id: 'p-flower', name: 'Flower', desc: 'petals on the fold line with side petals',
      f: function (c) { return [[0], [c.q, -c.q], [c.M]]; } },
    { id: 'p-lotus', name: 'Lotus', desc: 'layers of petals opening outward',
      f: function (c) { return [[0], [c.e, -c.e], [2 * c.e, -2 * c.e, c.M], [c.M + c.e, c.M - c.e]]; } },
    { id: 'p-star', name: 'Star', desc: 'points on the fold line, valleys between',
      f: function (c) { return [[0], [c.M], [c.h, -c.h, c.M + c.h, c.M - c.h]]; } },
    { id: 'p-honeycomb', name: 'Honeycomb', desc: 'hexagon cells, staggered rows',
      f: function (c) { return [[0, c.M], [c.e, -c.e, c.M + c.e, c.M - c.e], [c.q, -c.q, c.M + c.q, c.M - c.q]]; } },
    { id: 'p-checker', name: 'Checkerboard', desc: 'rows alternate on / off the fold line',
      f: function (c) { return [[0], [c.M], [0], [c.M]]; } },
    { id: 'p-brick', name: 'Brick / Scale', desc: 'staggered pairs like roof tiles',
      f: function (c) { return [[c.q, -c.q], [c.M + c.q, c.M - c.q], [c.q, -c.q]]; } },
    { id: 'p-fan', name: 'Fan', desc: 'one facet widens into three, then five',
      f: function (c) { return [[0], [0, c.h, -c.h], [0, c.h, -c.h, 2 * c.h, -2 * c.h]]; } },
    { id: 'p-chevron', name: 'Chevron', desc: 'V-shaped rows opening toward the girdle',
      f: function (c) { return [[c.M], [c.M + c.e, c.M - c.e], [c.M + c.q, c.M - c.q, c.q, -c.q]]; } },
    { id: 'p-sunflower', name: 'Sunflower', desc: 'dense rings of rays',
      f: function (c) { return [[0, c.M], [c.e, -c.e, c.M + c.e, c.M - c.e], [2 * c.e, -2 * c.e, c.M + 2 * c.e, c.M - 2 * c.e], [c.h, -c.h]]; } },
    { id: 'p-triangles', name: 'Triangles', desc: 'three kites per fold',
      f: function (c) { return [[0, c.t, 2 * c.t], [c.t / 2, c.t / 2 + c.t, c.t / 2 + 2 * c.t], [c.t / 4, c.t / 4 + c.t, c.t / 4 + 2 * c.t]]; } },
    { id: 'p-fol', name: 'Flower of Life', desc: 'rings of overlapping petals — best at 6 or 12-fold',
      f: function (c) { return [[c.e, -c.e], [c.M + c.e, c.M - c.e], [0, c.M], [c.q, -c.q, c.M + c.q, c.M - c.q]]; } },
    { id: 'p-fol2', name: 'Flower of Life (dense)', desc: 'petal rings to the culet — best at 6 or 12-fold',
      f: function (c) { return [[0], [c.M], [c.e, -c.e, c.M + c.e, c.M - c.e], [0, c.M]]; } }
  ];

  var DEF_CROWN = { C1: 34, C2: 29, C3: 25, S1: 21, UG: 42 };
  function crownAngle(g, type) { return g ? R.gemCrownAngle(g, type) : DEF_CROWN[type]; }
  function pavAngles(g, k) {
    var m = g ? g[3] : 41, b = g ? g[4] : 43;
    var pool = [[m], [m, b], [m, b, b + 1], [m, m + 1, b, b + 1], [m, m + 1, b, b + 1, b + 2]];
    return pool[Math.min(5, Math.max(1, k)) - 1];
  }

  function build(crownId, pavId, n, tw, gem) {
    var c = mkCtx(n, tw);
    var cs = CROWN.filter(function (s) { return s.id === crownId; })[0];
    var ps = PAV.filter(function (s) { return s.id === pavId; })[0];
    var out = { crown: [], pav: [] };
    if (cs) {
      var roles = cs.f(c);
      ['C1', 'C2', 'C3', 'S1', 'UG'].forEach(function (type) {
        if (!roles[type]) return;
        var idx = ring(c, roles[type]);
        out.crown.push({ type: type, angle: crownAngle(gem, type), indexes: idx,
          note: 'Crown ' + type + ' — ' + idx.length + ' (' + cs.name.toLowerCase() + ')' });
      });
    }
    if (ps) {
      var tiers = ps.f(c), ang = pavAngles(gem, tiers.length);
      tiers = tiers.slice(0, 5);
      tiers.forEach(function (offs, i) {
        var idx = ring(c, offs);
        out.pav.push({ type: 'P' + (i + 1), angle: ang[i], indexes: idx,
          note: 'Pavilion P' + (i + 1) + ' — ' + idx.length + ' (' + ps.name.toLowerCase() + ')' });
      });
    }
    return out;
  }

  function girdleFor(crown, pav, n) {
    var seen = {}, idx = [], S = W() / n;
    function add(i) { if (!seen[i]) { seen[i] = 1; idx.push(i); } }
    function outer(list) {
      var best = null;
      list.forEach(function (s) { if (!best || s.angle > best.angle) best = s; });
      return best ? best.indexes : [];
    }
    outer(crown).forEach(add); outer(pav).forEach(add);
    for (var k = 0; k < 2 * n; k++) add(toIdx(Math.round(k * S / 2)));
    idx.sort(function (a, b) { return a - b; });
    return { type: 'G1', angle: 90, indexes: idx, note: 'Girdle — ' + idx.length };
  }

  function clone(s) { return { type: s.type, angle: s.angle, indexes: s.indexes.slice(), note: s.note }; }

  function apply(crownId, pavId, n, tw, gem) {
    var sec = function (s) { return STYPE[s.type] && STYPE[s.type].section; };
    if (W() % n || (W() / n) % 2) return { error: n + '-fold does not divide the ' + W() + '-index wheel evenly — pick another fold.' };
    var keepCrown = !crownId, keepPav = !pavId;
    var made = build(crownId, pavId, n, tw, gem);
    var curCrown = steps.filter(function (s) { return sec(s) === 'Crown' && s.type !== 'T'; });
    var curPav = steps.filter(function (s) { return sec(s) === 'Pavilion'; });
    var crown = keepCrown ? curCrown.map(clone) : made.crown;
    var pav = keepPav ? curPav.map(clone) : made.pav;
    var tbl = steps.filter(function (s) { return s.type === 'T'; })[0];
    var total = 0; crown.concat(pav).forEach(function (s) { total += s.indexes.length; });
    if (total > 420) return { error: 'That is ' + total + ' facets — pick a lower fold for this style.' };
    var gir = girdleFor(crown, pav, n);
    var list = [{ type: 'T', angle: 0, indexes: tbl ? tbl.indexes.slice() : [], note: tbl ? tbl.note : 'Table' }]
      .concat(crown, [gir], pav);
    R.apply(list);
    if (gem && !keepCrown && !keepPav) R.setGem(gem); else R.setGem(null);
    return { total: total, facets: facets ? facets.length : 0 };
  }

  function foldValue() {
    var sel = document.getElementById('grFold'), f = sel ? parseInt(sel.value, 10) : NaN, ok = R.folds();
    if (ok.indexOf(f) < 0) f = ok.indexOf(8) >= 0 ? 8 : ok[Math.floor(ok.length / 2)];
    return f;
  }
  function twistValue() {
    var v = document.getElementById('gsTwist');
    return v ? parseInt(v.value, 10) : 1;
  }

  function buildPanel() {
    if (document.getElementById('gsGo')) return;
    var anchor = document.getElementById('grGo');
    if (!anchor) return;
    var host = anchor.closest('.rsect'); if (!host) return;
    var css = 'width:100%;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:5px;padding:4px 6px;font-size:11px;font-family:inherit;outline:none;';
    function opts(list, keep) {
      return (keep ? '<option value="">' + keep + '</option>' : '') +
        list.map(function (s) { return '<option value="' + s.id + '">' + s.name + '</option>'; }).join('');
    }
    var sect = document.createElement('div');
    sect.className = 'rsect';
    sect.innerHTML =
      '<div class="rlabel">Style Library — crown &amp; pavilion shapes</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:7px">' +
        '<div class="ai-field"><label>Crown style</label><select id="gsCrown" style="' + css + '">' + opts(CROWN, '— keep current crown —') + '</select></div>' +
        '<div class="ai-field"><label>Pavilion style</label><select id="gsPav" style="' + css + '">' + opts(PAV, '— keep current pavilion —') + '</select></div>' +
        '<div class="ai-field" style="grid-column:1/3"><label>Twist (spirals, pinwheels, windmills)</label><select id="gsTwist" style="' + css + '">' +
          '<option value="1">↻ gentle</option><option value="2">↻ medium</option><option value="3">↻ strong</option>' +
          '<option value="-1">↺ gentle</option><option value="-2">↺ medium</option><option value="-3">↺ strong</option></select></div>' +
      '</div>' +
      '<div style="display:flex;gap:6px">' +
        '<button id="gsGo" style="flex:1;padding:8px;border-radius:6px;border:none;background:linear-gradient(135deg,#7c5cff,#5a8bff);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">🎨 Build From Styles</button>' +
        '<button id="gsRnd" class="btn" title="Pick a crown and a pavilion style at random">🎲 Surprise</button>' +
      '</div>' +
      '<div id="gsInfo" style="font-size:10px;color:var(--muted);margin-top:6px;min-height:26px;line-height:1.5">Uses the Gemstone and Symmetry boxes above. Pick a style for one half or both.</div>';
    host.parentNode.insertBefore(sect, host.nextSibling);

    function say(t) { document.getElementById('gsInfo').innerHTML = t; }
    function desc() {
      var c = CROWN.filter(function (s) { return s.id === document.getElementById('gsCrown').value; })[0];
      var p = PAV.filter(function (s) { return s.id === document.getElementById('gsPav').value; })[0];
      var t = '';
      if (c) t += '<b>Crown:</b> ' + c.desc + '<br>';
      if (p) t += '<b>Pavilion:</b> ' + p.desc;
      say(t || 'Uses the Gemstone and Symmetry boxes above. Pick a style for one half or both.');
    }
    document.getElementById('gsCrown').addEventListener('change', desc);
    document.getElementById('gsPav').addEventListener('change', desc);

    function go(cid, pid) {
      var n = foldValue(), gname = document.getElementById('grGem').value, gem = gname ? R.gemByName(gname) : null;
      if (!cid && !pid) { say('Pick a crown style, a pavilion style, or both.'); return; }
      var r = apply(cid, pid, n, twistValue(), gem);
      if (r.error) { say('⚠ ' + r.error); return; }
      var nm = document.getElementById('dname');
      var cn = (CROWN.filter(function (s) { return s.id === cid; })[0] || {}).name, pn = (PAV.filter(function (s) { return s.id === pid; })[0] || {}).name;
      if (nm) nm.value = (gem ? gem[0].split(' (')[0] + ' ' : '') + (cn && pn ? cn + ' / ' + pn : (cn || pn)) + ' ' + n + '-fold';
      say('✓ ' + n + '-fold · ' + r.facets + ' facets' + (gem ? '<br>' + gem[0] + ' angles' : ''));
    }
    document.getElementById('gsGo').addEventListener('click', function () {
      go(document.getElementById('gsCrown').value, document.getElementById('gsPav').value);
    });
    document.getElementById('gsRnd').addEventListener('click', function () {
      var c = CROWN[Math.floor(Math.random() * CROWN.length)], p = PAV[Math.floor(Math.random() * PAV.length)];
      document.getElementById('gsCrown').value = c.id; document.getElementById('gsPav').value = p.id;
      go(c.id, p.id);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildPanel);
  else buildPanel();

  window.GemStyles = { crown: CROWN, pav: PAV, build: build, apply: apply, girdleFor: girdleFor, mkCtx: mkCtx };
})();
