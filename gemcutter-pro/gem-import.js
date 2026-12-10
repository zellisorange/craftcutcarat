/* ============================================================
   GemCutter Pro — PDF import for faceting-design tables (gem-import.js)
   Reads designs whose pages hold  "Pavilion * A = RI ..."  /  "Crown * A = RI ..."
   angle tables (several RI columns, index lists that wrap onto the next line).
   Anything else falls back to the old reader, with a safer wheel detection.
   Loaded LAST (after gem-shapes.js).
   ============================================================ */
(function () {
  'use strict';
  var oldParse = window.parsePDFText;

  /* the app only knows P1-P5, G1-G3, C1-C3 ... add the extra tier names such designs use */
  function addTypes() {
    var add = function (k, base, col) { if (!STYPE[k]) { STYPE[k] = Object.assign({}, STYPE[base], { label: k, defaultNote: '', col: col || STYPE[base].col }); } };
    add('P6', 'P5', '#aa1100'); add('P7', 'P5', '#881100');
    add('G4', 'G3', '#b89010'); add('G5', 'G3', '#a88000'); add('G6', 'G3', '#987000');
    add('C4', 'C3', '#7a44ff'); add('C5', 'C3', '#6a55ff'); add('C6', 'C3', '#5a66ff'); add('C7', 'C3', '#4a77ff');
    add('C8', 'UG', '#00b8a8'); add('C9', 'UG', '#00a898');
    for (var n = 10; n <= 40; n++) add('C' + n, n < 14 ? 'UG' : 'C3', n < 14 ? '#00a898' : '#8a55ff');
  }

  var ANG = /^\d{1,2}\.\d+°?$/, LAB = /^(?:[PGCS]\d{1,2}|UG|T)$/, RUN = /^\d{1,2}(?:-\d{1,2})*-?$/, RUN2 = /^\d{1,2}(?:-\d{1,2})+-?$/;

  function rows(seg, ncols) {
    var tk = seg.split(/\s+/).filter(Boolean), out = [], seen = {}, i = 0;
    function isStart(j) {
      if (!LAB.test(tk[j] || '')) return false;
      for (var c = 1; c <= ncols; c++) if (!ANG.test(tk[j + c] || '')) return false;
      return true;
    }
    while (i < tk.length) {
      if (!isStart(i)) { i++; continue; }
      var lab = tk[i], angs = [];
      for (var c = 1; c <= ncols; c++) angs.push(parseFloat(tk[i + c]));
      var j = i + ncols + 1, runs = [];
      if (RUN.test(tk[j] || '')) {
        runs.push(tk[j]); j++;
        while (/-$/.test(runs[runs.length - 1]) && j < tk.length && !isStart(j)) {
          if (RUN2.test(tk[j])) runs.push(tk[j]);
          j++;
        }
      }
      if (!seen[lab]) { seen[lab] = 1; out.push({ lab: lab, angs: angs, idx: runs.join('') }); }
      i = Math.max(i + ncols + 1, isStart(j) ? j : i + ncols + 1);
    }
    return out;
  }

  function parseTables(raw) {
    var hdr = /\b(Pavilion|Crown)\s*\*\s*([A-H])\s*=\s*RI/g, hs = [], m;
    while ((m = hdr.exec(raw))) hs.push({ sec: m[1], at: m.index, first: m[2] });
    if (!hs.length) return null;
    hs.forEach(function (h, k) { h.end = k + 1 < hs.length ? hs[k + 1].at : raw.length; });
    // bands in each block: letters listed in its heading  ("A = RI 1.60 to 1.70  B = ...")
    hs.forEach(function (h) {
      var head = raw.slice(h.at, h.at + 400), cut = head.search(/Facets/i); if (cut > 0) head = head.slice(0, cut);
      h.bands = []; var r = /([A-H])\s*=\s*RI\s*([\d.]+)\s*to\s*([\d.]+)/g, q;
      while ((q = r.exec(head))) h.bands.push({ L: q[1], lo: q[2], hi: q[3] });
      h.body = raw.slice(h.at + head.length, h.end);
    });
    return hs;
  }

  /* "Meet G2, G3, 1." -> ['G2','G3','C1']   (plain numbers are crown tiers) */
  function meetList(tail, sec) {
    var m = tail.match(/Meet\s+([^.\[]*)/); if (!m) return [];
    var out = [];
    m[1].replace(/\b([PG]\d+|\d+)\b/g, function (x) { out.push(/^\d+$/.test(x) ? 'C' + parseInt(x, 10) : x); return x; });
    return out;
  }

  /* IFC / Andrew Brown "cutting instructions" layout:  P1 39.98° 010-030-050 Form a TCP   and numbered crown rows  1 64.69° 010-030 ... */
  function parseIFC(raw, gear, filename) {
    var pi = raw.indexOf('PAVILION'), ci = raw.indexOf('CROWN');
    if (pi < 0 || ci < 0) return false;
    addTypes();
    var run = '((?:\\d{2,3}\\s*-\\s*)*\\d{2,3})', out = [];
    function scan(seg, rx, mk) {
      var starts = [], m, r = new RegExp(rx, 'g');
      while ((m = r.exec(seg))) starts.push({ at: m.index, end: r.lastIndex, m: m });
      starts.forEach(function (x, k) {
        var tail = seg.slice(x.end, k + 1 < starts.length ? starts[k + 1].at : seg.length).replace(/\bNote:.*$/, '').trim();
        mk(x.m, tail);
      });
    }
    function idx(str) { return str.split(/\s*-\s*/).map(function (q) { return parseInt(q, 10); }).map(function (n) { return n === 0 ? gear : n; }).filter(function (n) { return n >= 1 && n <= gear; }); }
    var pav = raw.slice(pi, ci), crn = raw.slice(ci);
    scan(pav, '\\b([PG]\\d)\\s+(\\d{1,2}\\.\\d+)°\\s+' + run, function (m, tail) {
      if (!STYPE[m[1]]) return;
      var st = { type: m[1], angle: parseFloat(m[2]), indexes: idx(m[3]), note: '', id: stepIdCounter++ };
      if (m[1][0] === 'P' && (/\bTCP\b/.test(tail) || (/Form\s+(?:a\s+)?FCP/i.test(tail) && !/Meet/.test(tail)))) st.cone = true;           // passes through the culet point
      st.meet = meetList(tail, 'P');
      out.push(st);
    });
    var n = 0;
    scan(crn, '(?:^|\\s)(\\d{1,2})\\s+(\\d{1,2}\\.\\d+)°\\s+' + run, function (m, tail) {
      var t = 'C' + parseInt(m[1], 10); if (!STYPE[t]) return;
      var st = { type: t, angle: parseFloat(m[2]), indexes: idx(m[3]), note: '', id: stepIdCounter++ };
      if (st.angle > 50) st.belt = true;
      st.meet = meetList(tail, 'C');
      if (/Form\s+FCP/i.test(tail)) st.fcp = 'form'; else if (/Meet\s+FCP/i.test(tail)) st.fcp = 'meet';
      out.push(st); n++;
    });
    if (!out.length || !n) return false;
    if (!out.some(function (x) { return x.fcp === 'meet'; })) out.push({ type: 'T', angle: 0, indexes: [1], note: '', id: stepIdCounter++ });   // no table when the crown ends in a point (FCP)
    var nm = raw.match(/Section\s+[A-Z]\s+(.+?)\s+To be cut/); var name = nm ? nm[1].trim() : filename;
    steps = out; setWheel(gear);
    if (typeof hiddenGroups !== 'undefined' && hiddenGroups.clear) hiddenGroups.clear();
    document.getElementById('dname').value = name;
    rebuildFacets(); renderStepList(); render();
    if (view === '3d') _t3RebuildGem();
    toast('PDF: "' + name + '" — ' + steps.length + ' steps · ' + facets.length + ' facets · ' + gear + '-index');
    return true;
  }

  window.parsePDFText = function (text, filename) {
    var raw = text.replace(/\s+/g, ' ').trim();
    var gm = raw.match(/Index gear\s*(\d+)/i) || raw.match(/<\s*(\d+)\s*>/) || raw.match(/\b(\d{2,3})\s*index\b/i);
    var gear = gm ? parseInt(gm[1], 10) : 96;
    if (gear !== 64 && gear !== 96 && gear !== 120) gear = 96;
    var hs = parseTables(raw);
    if (!hs) { var ifc = parseIFC(raw, gear, filename); if (ifc) return; }
    if (!hs) {                                   // not a table-style PDF: old reader, but with a sane wheel
      var fixed = raw.replace(/\b\d+\s*[\-–]?\s*index/gi, function (s) { var n = parseInt(s, 10); return (n === 64 || n === 96) ? s : 'x'; });
      return oldParse(fixed, filename);
    }
    addTypes();
    // which RI band?  (letters found in the tables)
    var letters = []; hs.forEach(function (h) { h.bands.forEach(function (b) { if (letters.indexOf(b.L) < 0) letters.push(b.L); }); });
    var all = []; hs.forEach(function (h) { h.bands.forEach(function (b) { if (!all.some(function (x) { return x.L === b.L; })) all.push(b); }); });
    var pick = letters[0];
    if (letters.length > 1 && typeof prompt === 'function') {
      var ans = prompt('This design has angle tables for several refractive indexes.\n' +
        all.map(function (b) { return b.L + ' = RI ' + b.lo + ' to ' + b.hi; }).join('\n') + '\n\nType the letter to load:', letters[0]);
      if (ans && letters.indexOf(ans.trim().toUpperCase()) >= 0) pick = ans.trim().toUpperCase();
    }
    var list = [];
    ['Pavilion', 'Crown'].forEach(function (sec) {
      var h = hs.filter(function (x) { return x.sec === sec && x.bands.some(function (b) { return b.L === pick; }); })[0];
      if (!h) return;
      var col = h.bands.map(function (b) { return b.L; }).indexOf(pick);
      rows(h.body, h.bands.length).forEach(function (r) {
        var idx = r.idx ? r.idx.split('-').map(function (s) { return parseInt(s, 10); }).filter(function (n) { return n >= 1 && n <= gear; }) : [];
        if (r.lab === 'T') idx = [1];
        if (!idx.length || !STYPE[r.lab]) return;
        var st = { type: r.lab, angle: r.angs[col], indexes: idx, note: '', id: stepIdCounter++ };
        if (sec === 'Pavilion' && r.lab === 'P1' && /Form\s*FCP/i.test(raw)) st.cone = true;      // main cone through the culet
        if (sec === 'Crown' && r.lab !== 'T' && st.angle > 50) st.belt = true;                      // steep girdle-kite tiers
        list.push(st);
      });
    });
    if (!list.length) return oldParse(text, filename);

    var nm = raw.match(/([A-Z][A-Za-z' ]{2,40}?)\s+©\s*Andrew/); var name = nm ? nm[1].trim() : filename;
    var band = all.filter(function (b) { return b.L === pick; })[0];
    if (/\beye\b/i.test(raw) && window.GemShapes && GemShapes.has('eyev')) setShape('eyev');
    steps = list;
    setWheel(gear);
    if (typeof hiddenGroups !== 'undefined' && hiddenGroups.clear) hiddenGroups.clear();
    document.getElementById('dname').value = name + (band ? ' (RI ' + band.lo + '–' + band.hi + ')' : '');
    rebuildFacets(); renderStepList(); render();
    if (view === '3d') _t3RebuildGem();
    toast('PDF: "' + name + '" — ' + steps.length + ' steps · ' + facets.length + ' facets' + (band ? ' · RI ' + band.lo + '–' + band.hi : ''));
  };
  /* a 120 button next to 96 / 64 */
  var _sw = window.setWheel;
  window.setWheel = function (n) {
    _sw.apply(this, arguments);
    ['96', '64', '120'].forEach(function (k) { var b = document.getElementById('btn' + k); if (b) b.classList.toggle('active', n === +k); });
  };
  function wheelBtn() {
    var b64 = document.getElementById('btn64'); if (!b64 || document.getElementById('btn120')) return;
    var b = document.createElement('button'); b.id = 'btn120'; b.textContent = '120'; b.onclick = function () { setWheel(120); };
    b.className = b64.className; b.style.cssText = b64.style.cssText;
    b64.parentNode.insertBefore(b, b64.nextSibling);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wheelBtn); else wheelBtn();
  window.GemImport = { rows: rows, parseTables: parseTables };
})();
