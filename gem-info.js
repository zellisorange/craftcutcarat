/* Craft Cut Carat — gem faceting data pop-up (click a gem card on the homepage) */
(function () {
  var GEMS = {
    Sapphire:   { hex:'#378ADD', mohs:'9',   ri:[1.762,1.778], optic:'Doubly refractive (uniaxial)',  pav:42, polish:'Diamond (50k to 100k) on a tin or ceramic lap. Oxide polishes struggle on corundum.', note:'Very hard, so expect slow cutting and use diamond throughout. Dichroic: check the rough orientation before you commit to a table.' },
    Ruby:       { hex:'#E24B4A', mohs:'9',   ri:[1.762,1.778], optic:'Doubly refractive (uniaxial)',  pav:42, polish:'Diamond (50k to 100k) on a tin or ceramic lap. Oxide polishes struggle on corundum.', note:'Very hard and dichroic: orient the table to show the best red. Fractures and silk are common in natural rough.' },
    Tanzanite:  { hex:'#534AB7', mohs:'6.5', ri:[1.691,1.700], optic:'Doubly refractive (biaxial)',   pav:42, polish:'Aluminum oxide, or fine diamond.', note:'Strongly trichroic (blue, violet, red-brown): orient for blue. One direction of perfect cleavage, and sensitive to heat, so keep the stone cool while cutting.' },
    Topaz:      { hex:'#85B7EB', mohs:'8',   ri:[1.609,1.643], optic:'Doubly refractive (biaxial)',   pav:42, polish:'Aluminum oxide. Fine diamond can help on problem facets.', note:'Perfect cleavage in one direction: do not cut a facet along the cleavage plane, and avoid thermal and mechanical shock.' },
    Emerald:    { hex:'#1D9E75', mohs:'7.5', ri:[1.565,1.602], optic:'Doubly refractive (uniaxial)',  pav:43, polish:'Cerium oxide.', note:'Brittle and usually included. Use light pressure, and consider step cuts that protect the corners.' },
    Diamond:    { hex:'#B5D4F4', mohs:'10',  ri:[2.417,2.419], optic:'Singly refractive',             pav:41, polish:'Diamond only.', note:'Specialist work: extreme hardness, four directions of perfect cleavage, and diamond-impregnated tooling.' },
    Amethyst:   { hex:'#7F77DD', mohs:'7',   ri:[1.544,1.553], optic:'Doubly refractive (uniaxial)',  pav:43, polish:'Cerium oxide, or alumina.', note:'Colour zoning is common: orient the rough so the deepest colour sits at the culet. Colour can fade or shift with heat.' },
    Tourmaline: { hex:'#ED93B1', mohs:'7',   ri:[1.614,1.666], optic:'Doubly refractive (uniaxial)',  pav:42, polish:'Aluminum oxide on a tin lap.', note:'Strongly dichroic: check the rough orientation before cutting. Many stones are included.' },
    Spinel:     { hex:'#D4537E', mohs:'8',   ri:[1.712,1.762], optic:'Singly refractive',             pav:42, polish:'Diamond (50k to 100k).', note:'Singly refractive, so there are no orientation worries and you can cut for yield. Hard and slow to cut.' },
    Aquamarine: { hex:'#85B7EB', mohs:'7.5', ri:[1.564,1.596], optic:'Doubly refractive (uniaxial)',  pav:43, polish:'Cerium oxide.', note:'Often clean and forgiving. Long crystals suit emerald or oval cuts.' },
    Garnet:     { hex:'#E24B4A', mohs:'7.5', ri:[1.72,1.82],   optic:'Singly refractive',             pav:42, polish:'Aluminum oxide on a tin lap.', note:'RI depends on the type: pyrope 1.72 to 1.756, almandine 1.77 to 1.82, rhodolite 1.72 to 1.76, spessartite 1.79 to 1.82, demantoid 1.88 to 1.94. Demantoid is closer to the 41 degree guidance.' },
    Zircon:     { hex:'#B5D4F4', mohs:'7.5', ri:[1.81,2.024],  optic:'Doubly refractive (uniaxial)',  pav:41, polish:'Aluminum oxide, or fine diamond.', note:'Brittle: facet junctions chip easily, so use light pressure and clean laps. Strong double refraction can show doubled back facets.' },
    Peridot:    { hex:'#97C459', mohs:'6.5', ri:[1.65,1.703],  optic:'Doubly refractive (biaxial)',   pav:42, polish:'Aluminum oxide, or cerium oxide.', note:'Scratches easily. Strong double refraction shows doubled back facets, so keep the pavilion mains symmetrical.' },
    Iolite:     { hex:'#534AB7', mohs:'7',   ri:[1.542,1.578], optic:'Doubly refractive (biaxial)',   pav:43, polish:'Cerium oxide, or aluminum oxide.', note:'Strong pleochroism (blue-violet along one axis, pale yellow-grey along another): orient the table to show the blue.' },
    Kunzite:    { hex:'#F4C0D1', mohs:'7',   ri:[1.66,1.681],  optic:'Doubly refractive (biaxial)',   pav:42, polish:'Cerium oxide, or aluminum oxide.', note:'Perfect cleavage in two directions, so it is fragile: do not place the table or girdle along a cleavage plane. Pale colours can fade in strong light.' },
    Benitoite:  { hex:'#185FA5', mohs:'6',   ri:[1.75,1.8],    optic:'Doubly refractive (uniaxial)',  pav:42, polish:'Aluminum oxide, or fine diamond.', note:'Rare, usually small rough. Strongly dichroic (blue versus colourless), so orientation decides the colour. Brittle.' }
  };

  var css = '' +
    '.gi-bg{position:fixed;inset:0;background:rgba(15,10,40,.72);z-index:99999;display:none;align-items:center;justify-content:center;padding:14px;}' +
    '.gi-bg.open{display:flex;}' +
    '.gi-box{background:#F3F0FF;color:#2A2160;width:100%;max-width:480px;max-height:92vh;overflow:auto;border-radius:16px;border:1px solid #7F77DD;box-shadow:0 20px 60px rgba(0,0,0,.5);font-family:Inter,system-ui,sans-serif;position:relative;}' +
    '.gi-head{display:flex;align-items:center;gap:14px;padding:20px 22px 14px;border-bottom:1px solid rgba(60,52,137,.18);}' +
    '.gi-name{font-family:"Cormorant Garamond",Georgia,serif;font-size:30px;line-height:1;color:#2A2160;}' +
    '.gi-sub{font-size:12px;color:#5B4FCF;margin-top:4px;letter-spacing:.04em;}' +
    '.gi-x{position:absolute;top:10px;right:12px;background:none;border:none;font-size:22px;line-height:1;color:#3C3489;cursor:pointer;padding:6px 10px;}' +
    '.gi-body{padding:8px 22px 4px;}' +
    '.gi-row{display:flex;gap:14px;justify-content:space-between;padding:9px 0;border-bottom:1px solid rgba(60,52,137,.10);font-size:13.5px;line-height:1.45;}' +
    '.gi-row:last-child{border-bottom:none;}' +
    '.gi-k{color:#5B4FCF;flex:0 0 40%;font-weight:500;}' +
    '.gi-v{flex:1;text-align:right;color:#2A2160;}' +
    '.gi-note{margin:6px 22px 4px;padding:11px 13px;background:rgba(127,119,221,.14);border-radius:10px;font-size:13px;line-height:1.5;}' +
    '.gi-fine{margin:10px 22px 0;font-size:10.5px;line-height:1.5;color:#5A5390;}' +
    '.gi-foot{display:flex;gap:10px;justify-content:flex-end;padding:14px 22px 20px;}' +
    '.gi-btn{font-family:inherit;font-size:13px;border-radius:99px;padding:9px 18px;cursor:pointer;border:1px solid #5B4FCF;}' +
    '.gi-btn.pri{background:#5B4FCF;color:#fff;}' +
    '.gi-btn.sec{background:transparent;color:#3C3489;}';

  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var bg = null;
  function ensure() {
    if (bg) return;
    bg = document.createElement('div');
    bg.className = 'gi-bg';
    bg.addEventListener('click', function (e) { if (e.target === bg) closeGem(); });
    document.body.appendChild(bg);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeGem(); });
  }

  function deg(n) { return n.toFixed(1) + '°'; }
  function crit(ri) { return Math.asin(1 / ri) * 180 / Math.PI; }

  window.closeGem = function () { if (bg) bg.classList.remove('open'); };

  window.openGem = function (name) {
    var g = GEMS[name];
    if (!g) { if (window.openStorePage) openStorePage('finished'); return; }
    ensure();
    var caSmall = crit(g.ri[1]);   /* highest RI gives the smallest critical angle */
    var caLarge = crit(g.ri[0]);   /* lowest RI gives the largest critical angle */
    var margin = g.pav - caLarge;
    var riText = (g.ri[0] === g.ri[1]) ? g.ri[0].toFixed(3) : (g.ri[0].toFixed(3) + ' – ' + g.ri[1].toFixed(3));
    var caText = (Math.abs(caSmall - caLarge) < 0.05) ? deg(caSmall) : (deg(caSmall) + ' – ' + deg(caLarge));

    var swatch = '<svg width="46" height="46" viewBox="0 0 38 38" aria-hidden="true"><polygon points="19,2 36,13 30,36 8,36 2,13" fill="' + g.hex + '" opacity="0.92"/><polygon points="19,2 36,13 19,11" fill="#fff" opacity="0.28"/></svg>';

    bg.innerHTML =
      '<div class="gi-box" role="dialog" aria-modal="true" aria-label="' + name + ' faceting data">' +
        '<button class="gi-x" onclick="closeGem()" aria-label="Close">✕</button>' +
        '<div class="gi-head">' + swatch + '<div><div class="gi-name">' + name + '</div><div class="gi-sub">FACETING DATA · MOHS ' + g.mohs + '</div></div></div>' +
        '<div class="gi-body">' +
          '<div class="gi-row"><span class="gi-k">Refractive index</span><span class="gi-v">' + riText + '</span></div>' +
          '<div class="gi-row"><span class="gi-k">Optic character</span><span class="gi-v">' + g.optic + '</span></div>' +
          '<div class="gi-row"><span class="gi-k">Critical angle</span><span class="gi-v">' + caText + '</span></div>' +
          '<div class="gi-row"><span class="gi-k">Starting pavilion main</span><span class="gi-v">' + g.pav + '° <span style="color:#5A5390;">(' + deg(margin) + ' above the largest critical angle)</span></span></div>' +
          '<div class="gi-row"><span class="gi-k">Polish</span><span class="gi-v">' + g.polish + '</span></div>' +
        '</div>' +
        '<div class="gi-note"><strong>Cutter’s note:</strong> ' + g.note + '</div>' +
        '<div class="gi-fine">Starting points only, not a substitute for ray tracing (GemRay, GemCad) or your own experience. Crown main angles are commonly around 30–40°, and shallower crowns tend to give more brilliance. Critical angle is calculated as arcsin(1 ÷ RI). RI ranges: GemSelect. Pavilion guidance: International Gem Society.</div>' +
        '<div class="gi-foot"><button class="gi-btn sec" onclick="closeGem()">Close</button><button class="gi-btn pri" onclick="closeGem();openStorePage(\'finished\')">Shop finished gems →</button></div>' +
      '</div>';
    bg.classList.add('open');
  };
})();
