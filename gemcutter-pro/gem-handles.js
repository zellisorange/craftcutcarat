/* ============================================================
   GemCutter Pro — grab handles on the tier edges (gem-handles.js)
   Loaded AFTER gem-solid.js (needs GemSolid.rings()).

   In the 3D view every tier edge gets a gold dot.
     - DRAG a dot in or out  -> moves where that tier is cut to
       (the tier below it and the table follow, the print updates).
     - DOUBLE-CLICK a dot    -> puts that edge back to the default.
   The dot always sits on the facet nearest the camera, so spin the
   stone and the dots follow.
   The position is saved on the step as  rIn  (0..1 of the girdle radius).
   ============================================================ */
(function () {
  'use strict';

  var grp = null, drag = null, hoverKey = '', tip = null, hint = null, ctlHooked = null;
  var ray = new THREE.Raycaster();
  var SIZE = 0.045;

  function key(r) { return r.side + ':' + r.tier.id; }
  function shape(phi) {
    try {
      if (window.GemSolid && GemSolid.scale) return GemSolid.scale(phi);
      var p = girdlePoint(phi, 1, 0, 0, 1); return Math.hypot(p[0], p[1]) || 1;
    } catch (e) { return 1; }
  }
  function lab(t) { return (STYPE[t.type] && STYPE[t.type].label) || t.type; }

  function ensureOverlay() {
    var wrap = document.getElementById('threeWrap'); if (!wrap) return;
    if (!tip) {
      tip = document.createElement('div');
      tip.style.cssText = 'position:absolute;left:12px;top:12px;padding:6px 10px;border-radius:6px;background:rgba(10,13,24,.85);color:#ffd34d;font:600 12px Arial,sans-serif;pointer-events:none;display:none;z-index:5;border:1px solid #ffd34d';
      wrap.appendChild(tip);
    }
    if (!hint) {
      hint = document.createElement('div');
      hint.style.cssText = 'position:absolute;left:12px;bottom:10px;padding:4px 9px;border-radius:6px;background:rgba(10,13,24,.7);color:#cfd6ee;font:11px Arial,sans-serif;pointer-events:none;z-index:5';
      hint.textContent = '● Drag a gold dot to move a tier edge  ·  double-click a dot to reset it';
      wrap.appendChild(hint);
    }
  }

  function describe(r) {
    var pct = Math.round(r.r * 100);
    if (r.last && r.side === 'crown') return lab(r.tier) + ' → table edge · table is ' + pct + '% of the girdle width';
    return lab(r.tier) + ' / ' + (r.next ? lab(r.next) : '?') + ' edge · ' + pct + '% of the way out from the center';
  }

  /* ---------- build / place the dots ---------- */
  function build() {
    if (!_t3s) return;
    if (grp) {
      _t3s.remove(grp);
      grp.children.forEach(function (m) { m.geometry.dispose(); m.material.dispose(); });
      grp = null;
    }
    ensureOverlay();
    hookControls();
    attach();
    var rings = (window.GemSolid && GemSolid.rings) ? GemSolid.rings() : [];
    grp = new THREE.Group();
    rings.forEach(function (r) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(SIZE, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xffd34d, depthTest: false, transparent: true, opacity: 0.95 }));
      m.renderOrder = 999;
      m.userData.ring = r; m.userData.key = key(r); m.userData.phi = null;
      grp.add(m);
    });
    _t3s.add(grp);
    place();
    if (drag) {                                  // keep holding the same dot after a rebuild
      var again = grp.children.filter(function (m) { return m.userData.key === drag.key; })[0];
      if (again) { again.userData.phi = drag.phi; drag.mesh = again; place(); }
    }
  }

  function place() {
    if (!grp || !_t3cam) return;
    var camPhi = Math.atan2(_t3cam.position.z, _t3cam.position.x);
    grp.children.forEach(function (m) {
      var r = m.userData.ring, t = r.tier, idx = t.indexes || [];
      if (!idx.length) { m.visible = false; return; }
      var phi = m.userData.phi;
      if (phi === null || !(drag && drag.mesh === m)) {
        var best = 1e9; phi = az(idx[0]);
        idx.forEach(function (i) {
          var p = az(i), d = Math.abs(Math.atan2(Math.sin(p - camPhi), Math.cos(p - camPhi)));
          if (d < best) { best = d; phi = p; }
        });
        m.userData.phi = phi;
      }
      var rr = shape(phi);
      var dd = (window.GemSolid && GemSolid.dist) ? GemSolid.dist(r.r, phi) : r.r * rr;
      m.position.set(dd * Math.cos(phi), r.y, dd * Math.sin(phi));
      m.scale.setScalar(drag && drag.mesh === m ? 1.5 : (hoverKey === m.userData.key ? 1.35 : 1));
      m.material.color.setHex(drag && drag.mesh === m ? 0xffffff : (hoverKey === m.userData.key ? 0xfff0a0 : 0xffd34d));
    });
  }

  function hookControls() {
    if (_t3ctl && ctlHooked !== _t3ctl) { ctlHooked = _t3ctl; _t3ctl.addEventListener('change', place); }
  }

  /* ---------- picking ---------- */
  function ndc(e) {
    var dom = _t3ren.domElement, rc = dom.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
  }
  function pick(e) {
    if (!grp) return null;
    ray.setFromCamera(ndc(e), _t3cam);
    var hit = ray.intersectObjects(grp.children, false);
    return hit.length ? hit[0].object : null;
  }

  var pending = false;
  function rebuildSoon() {
    if (pending) return; pending = true;
    requestAnimationFrame(function () { pending = false; window._t3RebuildGem(); });
  }

  function onDown(e) {
    if (view !== '3d' || e.button > 0) return;
    var m = pick(e); if (!m) return;
    drag = { mesh: m, key: m.userData.key, phi: m.userData.phi, tier: m.userData.ring.tier, id: e.pointerId };
    if (_t3ctl) _t3ctl.enabled = false;
    try { _t3ren.domElement.setPointerCapture(e.pointerId); } catch (x) { }
    e.stopImmediatePropagation(); e.preventDefault();
    tip.style.display = 'block'; tip.textContent = describe(m.userData.ring);
    place();
  }

  function onMove(e) {
    if (view !== '3d' || !grp) return;
    if (!drag) {
      var h = pick(e), k = h ? h.userData.key : '';
      if (k !== hoverKey) { hoverKey = k; _t3ren.domElement.style.cursor = k ? 'grab' : ''; place(); }
      return;
    }
    // where does the mouse ray cross the vertical plane through the axis at this tier's azimuth?
    var phi = drag.phi;
    ray.setFromCamera(ndc(e), _t3cam);
    var plane = new THREE.Plane(new THREE.Vector3(-Math.sin(phi), 0, Math.cos(phi)), 0), P = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, P)) return;
    var along = P.x * Math.cos(phi) + P.z * Math.sin(phi);
    var rho = (window.GemSolid && GemSolid.invDist) ? GemSolid.invDist(along, phi) : along / shape(phi);
    drag.tier.rIn = Math.max(0.05, Math.min(0.97, Math.round(rho * 1000) / 1000));
    _t3ren.domElement.style.cursor = 'grabbing';
    rebuildSoon();
    e.stopImmediatePropagation();
    var cur = grp.children.filter(function (m) { return m.userData.key === drag.key; })[0];
    if (cur) tip.textContent = describe(cur.userData.ring);
  }

  function onUp(e) {
    if (!drag) return;
    try { _t3ren.domElement.releasePointerCapture(drag.id); } catch (x) { }
    drag = null;
    if (_t3ctl) _t3ctl.enabled = true;
    tip.style.display = 'none';
    _t3ren.domElement.style.cursor = '';
    window._t3RebuildGem();
    if (typeof toast === 'function') toast('Tier edge moved — print will follow it');
  }

  function onDbl(e) {
    if (view !== '3d') return;
    var m = pick(e); if (!m) return;
    delete m.userData.ring.tier.rIn;
    window._t3RebuildGem();
    if (typeof toast === 'function') toast('Tier edge reset');
  }

  /* ---------- hook the 3D builder + the mouse ---------- */
  var origRebuild = window._t3RebuildGem;
  window._t3RebuildGem = function () { origRebuild.apply(this, arguments); build(); };

  function attach() {
    if (!_t3ren || attach.done === _t3ren) return;
    attach.done = _t3ren;
    var dom = _t3ren.domElement;
    dom.addEventListener('pointerdown', onDown, true);
    dom.addEventListener('pointermove', onMove, true);
    dom.addEventListener('pointerup', onUp, true);
    dom.addEventListener('pointercancel', onUp, true);
    dom.addEventListener('dblclick', onDbl, true);
  }
  window.GemHandles = { place: place, rings: function () { return GemSolid.rings(); } };
})();
