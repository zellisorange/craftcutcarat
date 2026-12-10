/* ============================================================
   GemCutter Pro — real faceted solid for the 3D view (gem-solid.js)
   Loaded AFTER the main script. Replaces _t3BuildGeomForGroup so the
   3D view is built from EVERY step (angle + index list), not a
   fixed schematic.

   HOW THE TIERS ARE SET IN STEPS (always anchored at the centre)
   Built from the girdle inward, in step order (steepest first):
     Tier 1 meets the girdle, tier 2 meets tier 1, tier 3 meets tier 2...
     Pavilion: the last tier ends exactly at the culet tip (centre anchor).
     Crown: the last tier ends at the table edge; the table cut closes it.
   Each facet is a plane at its tier's angle, pointing at the
   azimuth of its index position; the stone is cut from a block by
   all the planes (the way a real faceting machine cuts it).
   ============================================================ */
(function () {
  'use strict';

  var EPS = 1e-9;
  var GT = 0.04, GB = -0.04;     // girdle top / bottom height (girdle radius = 1)
  var RT = 0.54;                 // where the first crown tier starts (table edge)

  function rad(d) { return Math.min(89, Math.max(0.5, d)) * Math.PI / 180; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  function girdleScale(phi) {            // 1 for round stones; shape-aware otherwise
    try {
      if (typeof gemShape !== 'undefined' && gemShape === 'emerald' && typeof emeraldSupport === 'function') return emeraldSupport(phi);
      if (window.GemShapes && GemShapes.has && GemShapes.has(gemShape)) return GemShapes.support(phi);
      var p = girdlePoint(phi, 1, 0, 0, 1); return Math.hypot(p[0], p[1]) || 1;
    }
    catch (e) { return 1; }
  }

  // Emerald: step rows keep the SAME width all round the stone (not a fraction of each side),
  // so tier edges are measured inward from the edge by an absolute amount.
  function emeraldMode() { return typeof gemShape !== 'undefined' && gemShape === 'emerald' && typeof emeraldDims === 'function'; }
  function unitW() { return emeraldMode() ? emeraldDims().W : 1; }
  function dist(r, phi) {               // distance from the centre of a tier edge, along direction phi
    var rr = girdleScale(phi);
    return emeraldMode() ? Math.max(0, rr - (1 - r) * unitW()) : r * rr;
  }
  function invDist(d, phi) {            // the opposite: distance -> tier radius fraction
    var rr = girdleScale(phi);
    return emeraldMode() ? 1 - (rr - d) / unitW() : d / rr;
  }

  /* ---------- where each tier ends (its inner edge radius) ----------
     Default = even steps (as before). A step may carry  rIn  (0..1 of the
     girdle radius) = where its inner edge sits; that is what the grab
     handles in the 3D view change. */
  var RINGS = [];
  function bounds(list, rStart, rEnd, fixedEnd) {
    var n = list.length, GAP = 0.03, r = [rStart], k;
    for (k = 1; k <= n; k++) {
      var def = rStart + (rEnd - rStart) * k / n, o = list[k - 1].rIn;
      r.push((k === n && fixedEnd) ? rEnd : (typeof o === 'number' ? o : def));
    }
    if (!fixedEnd) r[n] = Math.max(0.15, Math.min(r[n], rStart - n * GAP));
    for (k = 1; k <= n; k++) r[k] = Math.min(r[k], r[k - 1] - GAP);
    for (k = n - 1; k >= 1; k--) r[k] = Math.max(r[k], r[k + 1] + GAP);
    return r;
  }

  /* ---------- collect the planes from the steps ---------- */
  function planesFromSteps() {
    var crown = [], pav = [], gird = [];
    steps.forEach(function (s) {
      var m = STYPE[s.type];
      if (!m || s.type === 'T') return;
      if (m.section === 'Pavilion') pav.push(s);
      else if (m.section === 'Girdle') gird.push(s);
      else crown.push(s);
    });
    function steepFirst(a, b) { return b.angle - a.angle; }   // stable: step order when already steepest-first
    crown = crown.slice().sort(steepFirst);
    pav = pav.slice().sort(steepFirst);

    var planes = [];
    function addPlane(N, P, grp, tid) {
      N = norm(N);
      planes.push({ n: N, d: dot(N, P), g: grp, tid: tid });
    }

    // ----- crown tiers: tier 1 meets the girdle, each next tier meets the one before,
    //       the last tier meets the table edge and the table cut closes it -----
    var yT;
    RINGS = [];
    // imported "meet the girdle" designs: steep girdle-kite tiers (belt) all start at the girdle together
    var beltC = crown.filter(function (s) { return s.belt; }), rbC = 1, yC = GT;
    if (beltC.length && beltC.length < crown.length) {
      crown = crown.filter(function (s) { return !s.belt; });
      rbC = 0.72; var tb = 0;
      beltC.forEach(function (tier) {
        var t = Math.tan(rad(tier.angle)), grp = STYPE[tier.type].grp; tb += t;
        tier.indexes.forEach(function (idx) {
          var phi = az(idx), c = Math.cos(phi), sn = Math.sin(phi), dd = dist(1, phi);
          addPlane([t * c, 1, t * sn], [dd * c, GT, dd * sn], grp, tier.id);
        });
      });
      yC = GT + (1 - rbC) * (tb / beltC.length) * unitW();
    }
    if (crown.length) {
      var cb = bounds(crown, rbC, RT, false);
      var y = yC;
      crown.forEach(function (tier, k) {
        var r0 = cb[k], t = Math.tan(rad(tier.angle)), grp = STYPE[tier.type].grp;
        tier.indexes.forEach(function (idx) {
          var phi = az(idx), c = Math.cos(phi), sn = Math.sin(phi), rr = girdleScale(phi);
          var dd = dist(r0, phi);
          addPlane([t * c, 1, t * sn], [dd * c, y, dd * sn], grp, tier.id);
        });
        y += (cb[k] - cb[k + 1]) * t * unitW();
        RINGS.push({ side: 'crown', tier: tier, r: cb[k + 1], y: y, last: k === crown.length - 1,
                     next: k < crown.length - 1 ? crown[k + 1] : null });
      });
      yT = y;
    } else { yT = GT + 0.35; }
    addPlane([0, 1, 0], [0, yT, 0], 0, -1);                  // the table

    // ----- pavilion tiers: tier 1 meets the girdle, each next tier meets the one
    //       before, the last tier ends exactly at the culet tip -----
    // imported designs with a "form culet point" main tier: that tier is a cone through the culet,
    // the steeper tiers are cut from the girdle edge (they keep the girdle level)
    var coneP = pav.filter(function (s) { return s.cone; })[0], pavDone = false;
    if (coneP) {
      var Rm = 0; for (var q = 0; q < 360; q++) Rm = Math.max(Rm, girdleScale(q * Math.PI / 180));
      var tc = Math.tan(rad(coneP.angle)), D = tc * Rm;
      coneP.indexes.forEach(function (idx) {
        var phi = az(idx), c = Math.cos(phi), sn = Math.sin(phi);
        addPlane([tc * c, -1, tc * sn], [0, -D, 0], STYPE[coneP.type].grp, coneP.id);
      });
      pav.forEach(function (tier) {
        if (tier === coneP) return;
        var t = Math.tan(rad(tier.angle)), grp = STYPE[tier.type].grp;
        tier.indexes.forEach(function (idx) {
          var phi = az(idx), c = Math.cos(phi), sn = Math.sin(phi), dp = dist(1, phi);
          addPlane([t * c, -1, t * sn], [dp * c, GB, dp * sn], grp, tier.id);
        });
      });
      pavDone = true;
    }
    if (pavDone) { /* done above */ }
    else if (pav.length) {
      var pb = bounds(pav, 1, 0, true);
      var yp = GB;
      pav.forEach(function (tier, k) {
        var rp = pb[k], t = Math.tan(rad(tier.angle)), grp = STYPE[tier.type].grp;
        tier.indexes.forEach(function (idx) {
          var phi = az(idx), c = Math.cos(phi), sn = Math.sin(phi), rr = girdleScale(phi);
          var dp = dist(rp, phi);
          addPlane([t * c, -1, t * sn], [dp * c, yp, dp * sn], grp, tier.id);
        });
        yp -= (pb[k] - pb[k + 1]) * t * unitW();
        if (k < pav.length - 1) RINGS.push({ side: 'pav', tier: tier, r: pb[k + 1], y: yp, last: false, next: pav[k + 1] });
      });
    } else { addPlane([0, -1, 0], [0, -0.45, 0], 101, -2); }

    // ----- girdle (vertical planes) -----
    var gcount = 0;
    gird.forEach(function (tier) {
      tier.indexes.forEach(function (idx) {
        var phi = az(idx), c = Math.cos(phi), sn = Math.sin(phi), rr = girdleScale(phi);
        addPlane([c, 0, sn], [rr * c, 0, rr * sn], 100, tier.id); gcount++;
      });
    });
    if (!gcount) {
      for (var j = 0; j < 64; j++) {
        var ph = 2 * Math.PI * j / 64, cc = Math.cos(ph), ss = Math.sin(ph), r2 = girdleScale(ph);
        addPlane([cc, 0, ss], [r2 * cc, 0, r2 * ss], 100, -3);
      }
    }
    return planes;
  }

  /* ---------- cut a block with the planes ---------- */
  function cube(s) {
    var v = [[-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s], [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s]];
    var f = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
    return f.map(function (ix) { return { v: ix.map(function (i) { return v[i].slice(); }), g: -1 }; });
  }

  function cut(faces, pl) {
    var out = [], cap = [];
    faces.forEach(function (f) {
      var poly = [], m = f.v.length;
      for (var i = 0; i < m; i++) {
        var a = f.v[i], b = f.v[(i + 1) % m];
        var da = dot(pl.n, a) - pl.d, db = dot(pl.n, b) - pl.d;
        if (da <= EPS) poly.push(a);
        if (Math.abs(da) <= EPS) cap.push(a);
        if ((da < -EPS && db > EPS) || (da > EPS && db < -EPS)) {
          var t = da / (da - db);
          var p = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
          poly.push(p); cap.push(p);
        }
      }
      if (poly.length >= 3) out.push({ v: poly, g: f.g, tid: f.tid });
    });
    // unique cap points
    var pts = [];
    cap.forEach(function (p) {
      for (var i = 0; i < pts.length; i++) {
        if (Math.abs(pts[i][0] - p[0]) < 1e-7 && Math.abs(pts[i][1] - p[1]) < 1e-7 && Math.abs(pts[i][2] - p[2]) < 1e-7) return;
      }
      pts.push(p);
    });
    if (pts.length >= 3) {
      var c = [0, 0, 0];
      pts.forEach(function (p) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; });
      c = [c[0] / pts.length, c[1] / pts.length, c[2] / pts.length];
      var u = Math.abs(pl.n[1]) < 0.9 ? norm(cross(pl.n, [0, 1, 0])) : norm(cross(pl.n, [1, 0, 0]));
      var w = cross(pl.n, u);
      pts.sort(function (p, q) {
        var dp = sub(p, c), dq = sub(q, c);
        return Math.atan2(dot(dp, w), dot(dp, u)) - Math.atan2(dot(dq, w), dot(dq, u));
      });
      out.push({ v: pts, g: pl.g, tid: pl.tid });
    }
    return out;
  }

  function cleanFaces(faces) {
    var res = [], seen = {};
    faces.forEach(function (f) {
      if (f.g === -1) return;
      var v = [];
      f.v.forEach(function (p) {
        var last = v[v.length - 1];
        if (!last || Math.abs(last[0] - p[0]) + Math.abs(last[1] - p[1]) + Math.abs(last[2] - p[2]) > 1e-7) v.push(p);
      });
      if (v.length > 2) {
        var a = v[0], b = v[v.length - 1];
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-7) v.pop();
      }
      if (v.length < 3) return;
      var n = [0, 0, 0], c = [0, 0, 0];
      for (var i = 1; i < v.length - 1; i++) {
        var cr = cross(sub(v[i], v[0]), sub(v[i + 1], v[0]));
        n[0] += cr[0]; n[1] += cr[1]; n[2] += cr[2];
      }
      var area = Math.hypot(n[0], n[1], n[2]) / 2;
      if (area < 1e-9) return;
      v.forEach(function (p) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; });
      c = [c[0] / v.length, c[1] / v.length, c[2] / v.length];
      var nn = norm(n);
      var key = [nn[0], nn[1], nn[2], c[0], c[1], c[2]].map(function (x) { return Math.round(x * 1e4); }).join(',');
      if (seen[key]) return;
      seen[key] = true;
      res.push({ v: v, g: f.g, tid: f.tid });
    });
    return res;
  }

  /* ---------- designs that give "meet" instructions: cut the tiers in order, each plane is
     set so it touches the vertex where the facets named in its "Meet ..." list come together ---------- */
  function solveMeet() {
    var faces = cube(4), byLabel = {}, RINGSX = [];
    RINGS = [];
    function vkey(p) { return Math.round(p[0] * 2e4) + ',' + Math.round(p[1] * 2e4) + ',' + Math.round(p[2] * 2e4); }
    var Rm = 0; for (var q = 0; q < 360; q++) Rm = Math.max(Rm, girdleScale(q * Math.PI / 180));
    var apexD = null, apexY = null;
    steps.forEach(function (tier) {
      var m = STYPE[tier.type]; if (!m || tier.type === 'T') return;
      byLabel[tier.type] = tier.id;
      var t = Math.tan(rad(tier.angle)), sec = m.section, grp = m.grp;
      var i0 = tier.indexes[0], phi0 = az(i0);
      var N0 = sec === 'Girdle' ? [Math.cos(phi0), 0, Math.sin(phi0)] : [t * Math.cos(phi0), sec === 'Pavilion' ? -1 : 1, t * Math.sin(phi0)];
      N0 = norm(N0);
      var d0;
      if (sec === 'Girdle') { d0 = girdleScale(phi0); }
      else if (sec === 'Crown' && tier.fcp === 'meet' && apexY !== null) { d0 = dot(N0, [0, apexY, 0]); }
      else if (sec === 'Pavilion' && tier.cone) {
        if (apexD === null) apexD = Math.tan(rad(tier.angle)) * Rm;
        d0 = dot(N0, [0, -apexD, 0]);
      } else {
        // vertices of the stone so far, with the tiers that meet there
        var V = {}, want = {}, nw = 0;
        (tier.meet || []).forEach(function (lb) { if (byLabel[lb] !== undefined && !want[byLabel[lb]]) { want[byLabel[lb]] = 1; nw++; } });
        faces.forEach(function (f) { f.v.forEach(function (p) {
          var k = vkey(p), e = V[k] || (V[k] = { p: p, t: {} }); e.t[f.tid] = 1; }); });
        var cand = [], bs = -1;
        Object.keys(V).forEach(function (k) {
          var e = V[k], p = e.p, sc = 0;
          if (Math.abs(p[0]) > 3 || Math.abs(p[1]) > 3 || Math.abs(p[2]) > 3) return;
          Object.keys(want).forEach(function (w) { if (e.t[w]) sc++; });
          var ang = Math.hypot(p[0], p[2]) < 1e-3 ? 0 : Math.abs(((Math.atan2(p[2], p[0]) - phi0 + Math.PI * 3) % (2 * Math.PI)) - Math.PI);
          cand.push({ p: p, sc: sc, ang: ang });
          if (sc > bs) bs = sc;
        });
        // try every vertex that meets the most named tiers; keep the one whose plane
        // makes all of this tier's facets and removes none of the earlier ones
        var cnt0 = {}; faces.forEach(function (f) { cnt0[f.tid] = (cnt0[f.tid] || 0) + 1; });
        var best = null, bScore = 1e18, tried = {}, RELAX = 0;
        for (var pass = 0; pass < 3; pass++) {
          RELAX = pass; if (best && bScore < 1000) break;
        cand.filter(function (c) { return c.sc >= Math.max(1, bs - (RELAX || 0)) && bs > 0; }).sort(function (x, y) { return x.ang - y.ang; }).slice(0, 40).forEach(function (c) {
          var dd = dot(N0, c.p), key = Math.round(dd * 1e5); if (tried[key]) return; tried[key] = 1;
          var f2 = faces;
          tier.indexes.forEach(function (idx) {
            var ph = az(idx), cc = Math.cos(ph), ss = Math.sin(ph);
            var Ni = norm(sec === 'Girdle' ? [cc, 0, ss] : [t * cc, sec === 'Pavilion' ? -1 : 1, t * ss]);
            f2 = cut(f2, { n: Ni, d: dd, g: grp, tid: tier.id });
          });
          var c1 = {}; f2.forEach(function (f) { c1[f.tid] = (c1[f.tid] || 0) + 1; });
          var vanished = 0, lost = 0;
          Object.keys(cnt0).forEach(function (k) { var a0 = cnt0[k], a1 = c1[k] || 0; if (a1 === 0) vanished++; if (a1 < a0) lost += a0 - a1; });
          var missing = Math.max(0, tier.indexes.length - (c1[tier.id] || 0));
          var score = vanished * 1000 + missing * 100 + lost + c.ang;
          if (score < bScore) { bScore = score; best = c.p; }
        });
        }
        if (nw === 0 || !best) {                      // "establish girdle width": through the girdle edge
          var dd = girdleScale(phi0); best = [dd * Math.cos(phi0), sec === 'Crown' ? GT : GB, dd * Math.sin(phi0)];
        }
        d0 = dot(N0, best);
        if (sec === 'Crown' && tier.fcp === 'form' && Math.abs(N0[1]) > 1e-6) apexY = d0 / N0[1];
      }
      tier.indexes.forEach(function (idx) {
        var phi = az(idx), c = Math.cos(phi), sn = Math.sin(phi);
        var N = sec === 'Girdle' ? [c, 0, sn] : [t * c, sec === 'Pavilion' ? -1 : 1, t * sn];
        N = norm(N);
        faces = cut(faces, { n: N, d: d0, g: grp, tid: tier.id });
      });
    });
    return faces;
  }

  var cacheKey = '', cacheFaces = null;
  function solid() {
    var key = JSON.stringify([steps.map(function (s) { return [s.type, s.angle, s.indexes, s.rIn, s.belt, s.cone, s.meet, s.fcp]; }),
      wheelSize, (typeof gemShape !== 'undefined' ? gemShape : ''), (typeof gemRatio !== 'undefined' ? gemRatio : '')]);
    if (key === cacheKey && cacheFaces) return cacheFaces;
    var faces;
    if (steps.some(function (s) { return s.meet; })) faces = solveMeet();
    else { faces = cube(4); planesFromSteps().forEach(function (pl) { faces = cut(faces, pl); }); }
    cacheFaces = cleanFaces(faces); cacheKey = key;
    return cacheFaces;
  }

  /* ---------- hand one group's faces to the renderer ---------- */
  function buildGroup(targetGrp) {
    var faces = solid().filter(function (f) { return f.g === targetGrp; });
    if (!faces.length) return null;
    var pos = [], edges = [];
    faces.forEach(function (f) {
      var v = f.v, m = v.length;
      for (var i = 1; i < m - 1; i++) {
        pos.push(v[0][0], v[0][1], v[0][2], v[i][0], v[i][1], v[i][2], v[i + 1][0], v[i + 1][1], v[i + 1][2]);
      }
      for (var k = 0; k < m; k++) edges.push(v[k], v[(k + 1) % m]);
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    g.userData.edges = edges;
    return g;
  }

  window._t3BuildGeomForGroup = buildGroup;
  window.GemSolid = { scale: girdleScale, dist: dist, invDist: invDist, faces: solid, planes: planesFromSteps, rings: function () { solid(); return RINGS.slice(); } };
})();
