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

  window.parsePDFText = function (text, filename) {
    var raw = text.replace(/\s+/g, ' ').trim();
    var gm = raw.match(/Index gear\s*(\d+)/i) || raw.match(/<\s*(\d+)\s*>/);
    var gear = gm ? parseInt(gm[1], 10) : 96;
    if (gear !== 64 && gear !== 96) gear = 96;
    var hs = parseTables(raw);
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
        list.push({ type: r.lab, angle: r.angs[col], indexes: idx, note: '', id: stepIdCounter++ });
      });
    });
    if (!list.length) return oldParse(text, filename);

    var nm = raw.match(/([A-Z][A-Za-z' ]{2,40}?)\s+©\s*Andrew/); var name = nm ? nm[1].trim() : filename;
    var band = all.filter(function (b) { return b.L === pick; })[0];
    if (/\beye\b/i.test(raw) && window.GemShapes && GemShapes.has('eye')) setShape('eye');
    steps = list;
    setWheel(gear);
    if (typeof hiddenGroups !== 'undefined' && hiddenGroups.clear) hiddenGroups.clear();
    document.getElementById('dname').value = name + (band ? ' (RI ' + band.lo + '–' + band.hi + ')' : '');
    rebuildFacets(); renderStepList(); render();
    if (view === '3d') _t3RebuildGem();
    toast('PDF: "' + name + '" — ' + steps.length + ' steps · ' + facets.length + ' facets' + (band ? ' · RI ' + band.lo + '–' + band.hi : ''));
  };
  window.GemImport = { rows: rows, parseTables: parseTables };
})();
