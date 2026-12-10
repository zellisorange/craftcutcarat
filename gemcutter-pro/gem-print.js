/* ============================================================
   GemCutter Pro — accurate print sheet + cutting-flow rules (gem-print.js)
   Loaded AFTER gem-solid.js. Replaces printDiagram().

   WHAT IT DOES
   1. Draws the crown / pavilion top views and the side profile from the SAME
      real solid the 3D view uses, so the print always matches the stone.
      The girdle is drawn ONCE (one outline).
   2. Prints ONE girdle row (G1) — several girdle steps are merged into it.
   3. Writes a "cut to ..." instruction for every step from the real geometry.

   RULES OF THE CUTTING FLOW
   R1  Pavilion tiers are cut first, in tier order  P1, P2, P3 ...
   R2  The girdle (G1) comes right AFTER the last pavilion tier that reaches
       the girdle edge. Pavilion tiers that do not reach the girdle (the
       inner ones) continue AFTER the girdle.
   R3  Then the crown tiers  C1, C2, C3, S1, UG  in that order.
   R4  The table is always last.
   R5  Each instruction only mentions things that are already cut when you
       get to that step:
         - touches the girdle        -> "Cut to girdle (G1)"
         - touches the center point  -> "center point (culet)"
         - touches the table edge    -> "table edge"
         - meets tiers already cut   -> "meet P1, P3"
         - meets only tiers cut LATER-> "Cut to set depth (P2 will meet it)"
   ============================================================ */
(function () {
  'use strict';

  var GT = 0.04, GB = -0.04;
  var PAV_ORDER = ['P1', 'P2', 'P3', 'P4', 'P5'];
  var GIR_ORDER = ['G1', 'G2', 'G3'];
  var CRN_ORDER = ['C1', 'C2', 'C3', 'S1', 'UG'];

  function vkey(p) { return Math.round(p[0] * 1e5) + ',' + Math.round(p[1] * 1e5) + ',' + Math.round(p[2] * 1e5); }
  function ord(list, t) { var i = list.indexOf(t); return i < 0 ? 99 : i; }

  /* ---------- what touches what, from the real solid ---------- */
  function analyse() {
    var faces = (window.GemSolid && window.GemSolid.faces) ? window.GemSolid.faces() : [];
    var edge = {}, info = {}, gTids = {};
    faces.forEach(function (f) {
      var t = f.tid, inf = info[t] = info[t] || { n: 0, tip: false, bandVertex: false, adj: {} };
      inf.n++;
      if (f.g === 100) gTids[t] = true;
      var m = f.v.length;
      for (var i = 0; i < m; i++) {
        var a = f.v[i], b = f.v[(i + 1) % m], ka = vkey(a), kb = vkey(b);
        var k = ka < kb ? ka + '|' + kb : kb + '|' + ka;
        (edge[k] = edge[k] || []).push(t);
        if (a[1] < -0.1 && Math.hypot(a[0], a[2]) < 1e-4) inf.tip = true;
        if (f.g !== 100 && (Math.abs(a[1] - GT) < 1e-6 || Math.abs(a[1] - GB) < 1e-6)) inf.bandVertex = true;
      }
    });
    Object.keys(edge).forEach(function (k) {
      var ts = edge[k];
      if (ts.length !== 2 || ts[0] === ts[1]) return;
      info[ts[0]].adj[ts[1]] = true; info[ts[1]].adj[ts[0]] = true;
    });
    return { faces: faces, info: info, gTids: gTids };
  }

  /* ---------- merged girdle (always ONE row) ---------- */
  function girdleRow() {
    var gs = steps.filter(function (s) { return STYPE[s.type] && STYPE[s.type].section === 'Girdle'; });
    if (!gs.length) return null;
    var seen = {}, idx = [];
    gs.forEach(function (s) { (s.indexes || []).forEach(function (i) { if (!seen[i]) { seen[i] = 1; idx.push(i); } }); });
    idx.sort(function (a, b) { return a - b; });
    return { type: 'G1', angle: 90, indexes: idx, note: '', ids: gs.map(function (s) { return s.id; }), isGirdle: true, steps: gs };
  }

  function tierName(s, all) {
    var lab = (STYPE[s.type] && STYPE[s.type].label) || s.type;
    var same = all.filter(function (o) { return o.type === s.type; });
    return same.length > 1 ? lab + String.fromCharCode(97 + same.indexOf(s)) : lab;
  }

  /* ---------- the cutting order + the instruction text ---------- */
  function plan() {
    var A = analyse(), info = A.info, gTids = A.gTids;
    var pav = steps.filter(function (s) { return STYPE[s.type] && STYPE[s.type].section === 'Pavilion'; })
      .sort(function (a, b) { return ord(PAV_ORDER, a.type) - ord(PAV_ORDER, b.type); });
    var crn = steps.filter(function (s) { return STYPE[s.type] && STYPE[s.type].section === 'Crown' && s.type !== 'T'; })
      .sort(function (a, b) { return ord(CRN_ORDER, a.type) - ord(CRN_ORDER, b.type); });
    var tbl = steps.filter(function (s) { return s.type === 'T'; });
    var other = steps.filter(function (s) { return !STYPE[s.type]; });
    var G = girdleRow();
    var all = steps.slice();

    function reachesGirdle(s) {
      var inf = info[s.id]; if (!inf) return false;
      if (inf.bandVertex) return true;
      return Object.keys(inf.adj).some(function (t) { return gTids[t]; });
    }

    // R1 + R2: where does the girdle go?
    var seq = [], gAt = -1;
    pav.forEach(function (s, i) { if (reachesGirdle(s)) gAt = i; });
    if (G) {
      if (gAt < 0) gAt = pav.length - 1;          // none reaches it: after the whole pavilion
      pav.forEach(function (s, i) { seq.push({ s: s, sec: 'PAVILION' }); if (i === gAt) seq.push({ s: G, sec: 'GIRDLE' }); });
      if (!pav.length) seq.push({ s: G, sec: 'GIRDLE' });
    } else {
      pav.forEach(function (s) { seq.push({ s: s, sec: 'PAVILION' }); });
    }
    crn.forEach(function (s) { seq.push({ s: s, sec: 'CROWN' }); });
    tbl.forEach(function (s) { seq.push({ s: s, sec: 'TABLE' }); });
    other.forEach(function (s) { seq.push({ s: s, sec: 'OTHER' }); });

    // name every tier
    var nameOf = {};   // tid -> label
    seq.forEach(function (r) {
      if (r.s.isGirdle) { r.name = 'G1'; r.s.ids.forEach(function (id) { nameOf[id] = 'G1'; }); }
      else { r.name = tierName(r.s, all); nameOf[r.s.id] = r.name; }
    });
    nameOf[-1] = 'table'; nameOf[-3] = 'G1';
    var secOf = {};    // tid -> 'PAVILION' | 'CROWN' | ... (a crown tier never "meets" a pavilion tier)
    seq.forEach(function (r) { (r.s.isGirdle ? r.s.ids : [r.s.id]).forEach(function (id) { secOf[id] = r.sec; }); });

    // instruction text
    var done = {};   // tid -> true (tiers already cut)
    var gDone = false;
    seq.forEach(function (r, n) {
      r.order = n + 1;
      var s = r.s, ids = s.isGirdle ? s.ids : [s.id];
      var inf = { n: 0, tip: false, adj: {} };
      ids.forEach(function (id) {
        var x = info[id]; if (!x) return;
        inf.n += x.n; inf.tip = inf.tip || x.tip;
        Object.keys(x.adj).forEach(function (t) { inf.adj[t] = true; });
      });
      var hasGirdleSteps = !!G;
      var gName = hasGirdleSteps ? 'G1' : 'girdle';
      var text;

      if (inf.n === 0 && s.type !== 'T') {
        text = '⚠ No facets form here (covered by other tiers) — check angle / index';
      } else if (s.isGirdle) {
        var meetsG = [];
        Object.keys(inf.adj).forEach(function (t) {
          var nm = nameOf[t]; if (!nm || nm === 'G1' || nm === 'table') return;
          if (done[t]) meetsG.push(nm);
        });
        meetsG = uniq(meetsG);
        text = meetsG.length ? 'Cut straight (90°) until it meets ' + meetsG.join(', ') + ' — sets girdle thickness'
          : 'Cut straight (90°) — sets girdle thickness';
        gDone = true;
      } else if (s.type === 'T') {
        var meetsT = [];
        Object.keys(inf.adj).forEach(function (t) { var nm = nameOf[t]; if (nm && nm !== 'G1' && nm !== 'table' && done[t]) meetsT.push(nm); });
        meetsT = uniq(meetsT);
        text = 'Cut flat' + (meetsT.length ? ' until the table meets ' + meetsT.join(', ') : '') + ' — polish last';
      } else {
        var to = [], meets = [], later = [];
        if (reachesGirdle(s)) to.push('girdle (' + gName + ')');
        if (inf.tip) to.push('center point (culet)');
        if (inf.adj[-1]) to.push('table edge');
        Object.keys(inf.adj).forEach(function (t) {
          var nm = nameOf[t]; if (!nm || nm === 'G1' || nm === 'table') return;
          if (gTids[t] || secOf[t] !== r.sec) return;
          (done[t] ? meets : later).push(nm);
        });
        meets = uniq(meets); later = uniq(later);
        if (to.length && meets.length) text = 'Cut to ' + to.join(' + ') + '; meet ' + meets.join(', ');
        else if (to.length) text = 'Cut to ' + to.join(' + ');
        else if (meets.length) text = 'Cut until facets meet ' + meets.join(', ');
        else if (later.length) text = 'Cut to set depth (' + later.join(', ') + ' will meet it)';
        else text = 'Cut to set depth';
      }

      // a note the user typed by hand is kept (not the automatic / default ones)
      var nt = (s.note || '').trim();
      if (!s.isGirdle && nt && STYPE[s.type] && nt !== STYPE[s.type].defaultNote && !/ — \d/.test(nt)) text += '  ·  ' + nt;

      r.text = text;
      ids.forEach(function (id) { done[id] = true; });
    });
    return seq;
  }
  function uniq(a) { var o = [], m = {}; a.forEach(function (x) { if (!m[x]) { m[x] = 1; o.push(x); } }); return o; }

  /* ---------- convex hull (side profile) ---------- */
  function hull(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    up.pop(); lo.pop(); return lo.concat(up);
  }

  /* ---------- facet counts + girdle check ---------- */
  function counts(faces) {
    var c = { crown: 0, girdle: 0, pav: 0, total: faces.length };
    faces.forEach(function (f) {
      if (f.g === 100) c.girdle++;
      else if (f.g === 101 || f.g === 102) c.pav++;
      else c.crown++;
    });
    return c;
  }
  function girdleCheck(faces) {
    var w = wheelSize, row = girdleRow(), formed = {}, list = [], k;
    faces.forEach(function (f) {
      if (f.g !== 100 || f.v.length < 3) return;
      var a = f.v[0], b = f.v[1], c = f.v[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      var nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, cx = 0, cz = 0;
      f.v.forEach(function (p) { cx += p[0]; cz += p[2]; });
      if (nx * cx + nz * cz < 0) { nx = -nx; nz = -nz; }
      var ph = Math.atan2(nz, nx); if (ph < 0) ph += 2 * Math.PI;
      var i = Math.round(ph / (2 * Math.PI) * w) % w + 1;
      formed[i] = true;
    });
    Object.keys(formed).forEach(function (i) { list.push(+i); });
    list.sort(function (x, y) { return x - y; });
    var missing = [];
    if (row) row.indexes.forEach(function (i) { if (!formed[i]) missing.push(i); });
    var gap = 0;
    for (k = 0; k < list.length; k++) gap = Math.max(gap, ((list[(k + 1) % list.length] - list[k]) + w) % w || w);
    var res = { row: !!row, n: list.length, gap: gap, gapDeg: Math.round(gap / w * 360), missing: missing, level: 'ok', text: '' };
    if (!list.length || gap * 2 >= w) {
      res.level = 'bad';
      res.text = '⚠ GIRDLE CANNOT BE CUT: the girdle facets do not go all the way around the stone (a gap of ' + res.gapDeg + '°). Add girdle indexes so no two are more than ' + Math.floor(w / 3) + ' index steps apart.';
    } else if (missing.length) {
      res.level = 'bad';
      res.text = '⚠ Girdle index ' + missing.join(', ') + ' makes no facet (covered by its neighbours) — leave ' + (missing.length > 1 ? 'those' : 'it') + ' out of G1.';
    } else if (gap > w / 3) {
      res.level = 'warn';
      res.text = '⚠ Girdle has only ' + res.n + ' facets, ' + res.gapDeg + '° between the widest pair — sharp corners; add more girdle indexes for a rounder outline.';
    } else {
      res.text = '✓ Girdle OK: ' + res.n + ' vertical facets, every index forms a facet, largest gap ' + res.gapDeg + '°.' + (row ? '' : ' (no G1 step — standard 64-sided girdle shown)');
    }
    return res;
  }

  /* ---------- the print sheet ---------- */
  function printDiagram2() {
    var name = (document.getElementById('dname').value || '').trim() || 'My Design';
    var seq = plan();
    var A = analyse(), faces = A.faces, CNT = counts(faces), GC = girdleCheck(faces);

    var CPX = CNT.total > 110;     // complex design: bigger sheet, shaded tiers, repeated labels
    var W = CPX ? 1100 : 820, H = Math.max(1060, 600 + seq.length * 26 + 250 + seq.reduce(function (t, r) { return t + Math.max(0, Math.ceil((r.s.indexes || []).join('-').length * 5.6 / (CPX ? 460 : 230)) - 1) * 12; }, 0));
    var cv = document.createElement('canvas');
    cv.width = W * 2; cv.height = H * 2;
    var ctx = cv.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);

    function ln(x1, y1, x2, y2, w, col) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col || '#000'; ctx.lineWidth = w || 0.7; ctx.stroke(); }
    function tx(t, x, y, al, bl, fo, col) { ctx.font = fo || '11px Arial,sans-serif'; ctx.fillStyle = col || '#000'; ctx.textAlign = al || 'left'; ctx.textBaseline = bl || 'alphabetic'; ctx.fillText(t, x, y); }
    function az2(idx) { return ((idx - 1) / wheelSize) * 2 * Math.PI; }

    // title
    tx(name, W / 2, 20, 'center', 'top', 'bold 17px Arial,sans-serif');
    tx('GemCutter Pro  ·  craftcutcarat.com', W / 2, 40, 'center', 'top', '11px Arial,sans-serif', '#444');
    tx(new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }) + '  ·  ' + CNT.total + ' facets  ·  ' + wheelSize + '-index', W / 2, 54, 'center', 'top', '10px Arial,sans-serif', '#666');
    ln(20, 68, W - 20, 68, 1);

    // tier name per step id
    var nameOf = {};
    seq.forEach(function (r) { if (r.s.isGirdle) r.s.ids.forEach(function (id) { nameOf[id] = 'G1'; }); else nameOf[r.s.id] = r.name; });

    // ---- top views, drawn from the real solid ----
    var R = CPX ? 185 : 112, CX1 = CPX ? 235 : 148, CY1 = CPX ? 290 : 215, CX2 = CPX ? 665 : 420, CY2 = CY1;
    var SHADE = { S1: '#f2f2f2', C3: '#e4e4e4', C2: '#d6d6d6', C1: '#c8c8c8', UG: '#b8b8b8', P1: '#f2f2f2', P2: '#e4e4e4', P3: '#d6d6d6', P4: '#c8c8c8', P5: '#b8b8b8' };
    var typeOf = {};
    steps.forEach(function (s) { typeOf[s.id] = s.type; });

    // scale so the widest corner of the real girdle outline fits
    var ext = 1;
    faces.forEach(function (f) { f.v.forEach(function (p) { ext = Math.max(ext, Math.hypot(p[0], p[2])); }); });
    var RS = R / ext;

    function topView(CX, CY, groups, title) {
      var mine = faces.filter(function (f) { return groups.indexOf(f.g) >= 0; });
      mine.forEach(function (f) {
        ctx.beginPath();
        f.v.forEach(function (p, i) { var X = CX + RS * p[2], Y = CY + RS * (-p[0]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.closePath();
        if (CPX && SHADE[typeOf[f.tid]]) { ctx.fillStyle = SHADE[typeOf[f.tid]]; ctx.fill(); }
        ctx.strokeStyle = '#000'; ctx.lineWidth = CPX ? 0.7 : 0.9; ctx.stroke();
      });
      // (no extra circle: the outer edge of these facets IS the one girdle line)

      // one label per tier, on the biggest facet nearest the top of the drawing
      var best = {};
      mine.forEach(function (f) {
        if (f.tid < 0) return;
        var cx = 0, cz = 0, a2 = 0;
        f.v.forEach(function (p) { cx += p[0]; cz += p[2]; });
        cx /= f.v.length; cz /= f.v.length;
        var area = 0; for (var i = 0; i < f.v.length; i++) { var p1 = f.v[i], p2 = f.v[(i + 1) % f.v.length]; area += p1[0] * p2[2] - p2[0] * p1[2]; }
        area = Math.abs(area) / 2;
        var ang = Math.atan2(cz, cx); if (ang < 0) ang += 2 * Math.PI;      // 0 = index 1
        var score = ang > Math.PI ? ang - 2 * Math.PI : ang;               // closest to index 1
        var cur = best[f.tid];
        if (!cur || Math.abs(score) < Math.abs(cur.score) - 1e-6) best[f.tid] = { cx: cx, cz: cz, area: area, score: score };
      });
      Object.keys(best).forEach(function (t) {
        var b = best[t], nm = nameOf[t]; if (!nm) return;
        if (b.area * RS * RS < 45) return;
        tx(nm, CX + RS * b.cz, CY + RS * (-b.cx), 'center', 'middle', 'bold 8px Arial,sans-serif', '#333');
      });
      if (CPX) {      // repeat each tier's name round the stone so any part of a complex pattern can be read
        var per = {};
        mine.forEach(function (f) {
          if (f.tid < 0 || !nameOf[f.tid]) return;
          var cx = 0, cz = 0, ar = 0, i;
          f.v.forEach(function (p) { cx += p[0]; cz += p[2]; });
          cx /= f.v.length; cz /= f.v.length;
          for (i = 0; i < f.v.length; i++) { var p1 = f.v[i], p2 = f.v[(i + 1) % f.v.length]; ar += p1[0] * p2[2] - p2[0] * p1[2]; }
          var an = Math.atan2(cz, cx); if (an < 0) an += 2 * Math.PI;
          (per[f.tid] = per[f.tid] || []).push({ an: an, cx: cx, cz: cz, ar: Math.abs(ar) / 2 });
        });
        Object.keys(per).forEach(function (t) {
          var arr = per[t], used = {};
          for (var k = 0; k < 6; k++) {
            var target = k * Math.PI / 3, bi = -1, bd = 9;
            arr.forEach(function (o, j) {
              if (used[j] || o.ar * RS * RS < 30) return;
              var d = Math.abs(o.an - target); d = Math.min(d, 2 * Math.PI - d);
              if (d < bd) { bd = d; bi = j; }
            });
            if (bi < 0 || bd > 0.5) continue;
            used[bi] = true;
            tx(nameOf[t], CX + RS * arr[bi].cz, CY + RS * (-arr[bi].cx), 'center', 'middle', 'bold 7px Arial,sans-serif', '#222');
          }
        });
      }
      if (groups.indexOf(0) >= 0) {
        var tf = faces.filter(function (f) { return f.tid === -1; })[0];
        if (tf) {
          var cx0 = 0, cz0 = 0; tf.v.forEach(function (p) { cx0 += p[0]; cz0 += p[2]; });
          tx('T', CX + RS * cz0 / tf.v.length, CY + RS * (-cx0 / tf.v.length), 'center', 'middle', 'bold 9px Arial,sans-serif', '#333');
        }
      }
      // index labels
      for (var i = 1; i <= wheelSize; i += wheelSize / (CPX ? 16 : 8)) {
        var a = az2(i) - Math.PI / 2;
        tx(String(Math.round(i)), CX + (R + 14) * Math.cos(a), CY + (R + 14) * Math.sin(a), 'center', 'middle', '9px Arial,sans-serif');
      }
      tx(title + '  ·  ' + mine.length + ' facets' + (groups.indexOf(0) >= 0 ? ' (incl. table)' : ''), CX, CY + R + 24, 'center', 'top', 'bold 11px Arial,sans-serif');
    }
    topView(CX1, CY1, [0, 1, 2, 3], 'Crown');
    topView(CX2, CY2, [101, 102], 'Pavilion');

    // ---- side profile from the real solid ----
    var pts = [];
    faces.forEach(function (f) { f.v.forEach(function (p) { pts.push([p[0], p[1]]); }); });
    var PX = CPX ? 985 : 690, PY = CPX ? 250 : 190, S = CPX ? 68 : 80, hullPts = pts.length ? hull(pts) : [];
    var xmax = 1, ymax = GT, ymin = GB;
    pts.forEach(function (p) { xmax = Math.max(xmax, Math.abs(p[0])); ymax = Math.max(ymax, p[1]); ymin = Math.min(ymin, p[1]); });
    var wUnits = 2 * xmax;
    if (hullPts.length > 2) {
      // side view: depth axis (y) is vertical, x is the width
      ctx.beginPath();
      hullPts.forEach(function (p, i) { var X = PX + S * p[0], Y = PY - S * p[1]; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      ctx.closePath(); ctx.fillStyle = '#f0f0f0'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
    }
    var tfa = faces.filter(function (f) { return f.tid === -1; })[0], tHalf = 0;
    if (tfa) tfa.v.forEach(function (p) { tHalf = Math.max(tHalf, Math.abs(p[0])); });
    var yG = 0, X1 = PX + S * xmax;
    // C bracket
    ln(X1 + 8, PY - S * ymax, X1 + 8, PY - S * yG, 0.5, '#444'); ln(X1 + 5, PY - S * ymax, X1 + 11, PY - S * ymax, 0.5, '#444'); ln(X1 + 5, PY, X1 + 11, PY, 0.5, '#444');
    tx('C', X1 + 13, PY - S * ymax / 2, 'left', 'middle', '10px Arial,sans-serif', '#333');
    // P bracket
    ln(X1 + 8, PY, X1 + 8, PY - S * ymin, 0.5, '#444'); ln(X1 + 5, PY - S * ymin, X1 + 11, PY - S * ymin, 0.5, '#444');
    tx('P', X1 + 13, PY - S * ymin / 2, 'left', 'middle', '10px Arial,sans-serif', '#333');
    // W bracket
    var yB = PY - S * ymin + 8;
    ln(PX - S * xmax, yB, PX + S * xmax, yB, 0.5, '#444'); ln(PX - S * xmax, yB - 3, PX - S * xmax, yB + 3, 0.5, '#444'); ln(PX + S * xmax, yB - 3, PX + S * xmax, yB + 3, 0.5, '#444');
    tx('W', PX, yB + 4, 'center', 'top', '10px Arial,sans-serif', '#333');
    // T bracket
    if (tHalf > 0) {
      var yT2 = PY - S * ymax - 8;
      ln(PX - S * tHalf, yT2, PX + S * tHalf, yT2, 0.5, '#444'); ln(PX - S * tHalf, yT2 - 3, PX - S * tHalf, yT2 + 3, 0.5, '#444'); ln(PX + S * tHalf, yT2 - 3, PX + S * tHalf, yT2 + 3, 0.5, '#444');
      tx('T', PX, yT2 - 4, 'center', 'bottom', '10px Arial,sans-serif', '#333');
    }
    var pct = function (v) { return (100 * v / wUnits).toFixed(1) + '%'; };
    tx('Profile', PX, yB + 20, 'center', 'top', 'bold 11px Arial,sans-serif');
    tx('Depth ' + pct(ymax - ymin) + '  ·  Table ' + (tHalf ? pct(2 * tHalf) : '—'), PX, yB + 35, 'center', 'top', '9px Arial,sans-serif', '#555');
    tx('Facets: crown ' + CNT.crown + ' + girdle ' + CNT.girdle + ' + pavilion ' + CNT.pav, PX, yB + 50, 'center', 'top', '9px Arial,sans-serif', '#555');
    tx('TOTAL ' + CNT.total + ' facets', PX, yB + 63, 'center', 'top', 'bold 11px Arial,sans-serif', '#000');

    // ---- separator ----
    var sepY = CY1 + R + 42;
    ln(20, sepY, W - 20, sepY, 1);

    // ---- cutting order table ----
    var ty = sepY + 8;
    var c0 = 26, c1 = 52, c2 = 100, c3 = 168, c4 = CPX ? 640 : 410;
    tx('ORDER OF WORK:  pavilion  →  girdle (after the last pavilion tier that reaches it)  →  crown  →  table last',
      c0, ty, 'left', 'top', '9px Arial,sans-serif', '#666');
    ty += 14;
    ln(20, ty, W - 20, ty, 0.5); ty += 8;
    tx('#', c0, ty, 'left', 'top', 'bold 10px Arial,sans-serif', '#555');
    tx('Tier', c1, ty, 'left', 'top', 'bold 10px Arial,sans-serif', '#555');
    tx('Angle', c2, ty, 'left', 'top', 'bold 10px Arial,sans-serif', '#555');
    tx('Index Positions', c3, ty, 'left', 'top', 'bold 10px Arial,sans-serif', '#555');
    tx('Cut Instruction', c4, ty, 'left', 'top', 'bold 10px Arial,sans-serif', '#555');
    ty += 14; ln(20, ty, W - 20, ty, 0.5); ty += 8;

    function wrapIdx(text, maxW, px) {
      ctx.font = px + 'px Arial,sans-serif';
      var parts = text.split('-'), lines = [], cur = '';
      parts.forEach(function (p, i) {
        var piece = p + (i < parts.length - 1 ? '-' : '');
        if (cur && ctx.measureText(cur + piece).width > maxW) { lines.push(cur); cur = piece; } else cur += piece;
      });
      if (cur) lines.push(cur);
      return lines;
    }
    function fit(text, maxW) {
      for (var px = 11; px >= 6; px -= 0.25) { ctx.font = px + 'px Arial,sans-serif'; if (ctx.measureText(text).width <= maxW) return { t: text, px: px }; }
      ctx.font = '6px Arial,sans-serif'; var t = text;
      while (t.length > 4 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
      return { t: t + '…', px: 6 };
    }
    function wrap(text, maxW, px) {
      ctx.font = px + 'px Arial,sans-serif';
      var words = text.split(' '), lines = [], cur = '';
      words.forEach(function (w) {
        var t = cur ? cur + ' ' + w : w;
        if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
      });
      if (cur) lines.push(cur);
      return lines;
    }

    var lastSec = '';
    seq.forEach(function (r) {
      if (r.sec !== lastSec) {
        var head = r.sec + (lastSec && lastSec === 'GIRDLE' && r.sec === 'PAVILION' ? ' (continued)' : '');
        ty += 2; tx(head, c0, ty, 'left', 'top', 'bold 12px Arial,sans-serif'); ty += 16; lastSec = r.sec;
      }
      var s = r.s;
      var idxStr = s.type === 'T' ? '(table)' : (s.indexes || []).join('-');
      var lines = wrap(r.text, W - 20 - c4, 10);
      var il = wrapIdx(idxStr, c4 - c3 - 12, 10);
      var rowH = Math.max(17, lines.length * 12 + 5, il.length * 12 + 5);
      tx(String(r.order), c0, ty, 'left', 'top', '11px Arial,sans-serif', '#555');
      tx(r.name, c1, ty, 'left', 'top', 'bold 11px Arial,sans-serif');
      tx(s.type === 'T' ? '—' : s.angle.toFixed(2) + '°', c2, ty, 'left', 'top', '11px Arial,sans-serif');
      il.forEach(function (L, i) { tx(L, c3, ty + i * 12, 'left', 'top', '10px Arial,sans-serif'); });
      lines.forEach(function (L, i) { tx(L, c4, ty + i * 12, 'left', 'top', '10px Arial,sans-serif', r.text.indexOf('⚠') === 0 ? '#b00020' : '#222'); });
      ty += rowH;
    });
    ty += 4;

    // ---- girdle check ----
    tx('GIRDLE CHECK', c0, ty, 'left', 'top', 'bold 12px Arial,sans-serif'); ty += 16;
    wrap(GC.text, W - 60, 11).forEach(function (L) {
      tx(L, c0, ty, 'left', 'top', 'bold 11px Arial,sans-serif', GC.level === 'ok' ? '#1a6b2a' : '#b00020'); ty += 14;
    });
    ty += 4;

    // ---- gemstone critical-angle block (only when the design was made for a gemstone) ----
    var _gem = (window.GemRandomizer && GemRandomizer.currentGem) ? GemRandomizer.currentGem() : null;
    if (_gem) {
      ty += 2;
      tx('GEMSTONE', c0, ty, 'left', 'top', 'bold 12px Arial,sans-serif'); ty += 16;
      tx(_gem[0] + '   ·   RI ' + _gem[1] + '   ·   critical angle ' + _gem[2] + '°', c0, ty, 'left', 'top', 'bold 11px Arial,sans-serif'); ty += 16;
      tx('Recommended: pavilion main ' + _gem[3] + '° / break ' + _gem[4] + '°   ·   crown main ' + _gem[5] + '° / break ' + _gem[6] + '° / star ' + _gem[7] + '°', c0, ty, 'left', 'top', '11px Arial,sans-serif', '#444'); ty += 16;
      var pv = steps.filter(function (s) { return STYPE[s.type] && STYPE[s.type].section === 'Pavilion'; }).map(function (s) { return s.angle; });
      if (pv.length) {
        var lo = Math.min.apply(null, pv), ok = lo > _gem[2];
        tx((ok ? '✓ ' : '⚠ ') + 'Lowest pavilion facet ' + lo.toFixed(2) + '°  ' + (ok ? 'is above' : 'is BELOW') + ' the ' + _gem[2] + '° critical angle' + (ok ? '' : ' — light will leak (window)'),
          c0, ty, 'left', 'top', 'bold 11px Arial,sans-serif', ok ? '#1a6b2a' : '#b00020');
        ty += 16;
      }
    }

    // footer
    ln(20, H - 22, W - 20, H - 22, 0.7);
    tx('Generated by GemCutter Pro  ·  craftcutcarat.com  ·  Print and bring to the machine!', W / 2, H - 14, 'center', 'bottom', '9px Arial,sans-serif', '#888');

    var a = document.createElement('a');
    a.download = (name.replace(/\s+/g, '_') + '_diagram.png');
    a.href = cv.toDataURL('image/png');
    a.click();
    toast('📄 Diagram downloaded!');
  }

  window.printDiagram = printDiagram2;
  window.GemFlow = { plan: plan, analyse: analyse, counts: counts, girdleCheck: girdleCheck };
})();
