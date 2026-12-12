/* Satzwerk – Auswertungen: Muskelkarte, Erholung, Balance, Wochenziele, Konsistenz, Level, Entwicklungsstufen, Trends.
   Liest nur Daten über window.Tagebuch; ändert nichts. */
(function () {
  'use strict';
  var T, $ = function (s, el) { return (el || document).querySelector(s); };
  var DAY = 864e5;

  /* ---------- Zuordnung Übung → Muskeln (Gewicht: 1 = Hauptmuskel, 0,5 = Hilfsmuskel) ---------- */
  var RULES = [
    [/butterfly reverse|hintere schulter|reverse fly|face ?pull/, { hschulter: 1, ruecken: 0.5 }],
    [/latzug|klimmz|pulldown/, { ruecken: 1, bizeps: 0.5 }],
    [/ruder/, { ruecken: 1, hschulter: 0.5, bizeps: 0.5 }],
    [/überzüge|ueberzuege|latiss|pullover/, { ruecken: 1 }],
    [/brustpresse|bankdr|chest press|liegestütz/, { brust: 1, trizeps: 0.5, schultern: 0.5 }],
    [/butterfly|pec|fliegende|cable cross/, { brust: 1 }],
    [/schulterdr|military|overhead press/, { schultern: 1, trizeps: 0.5 }],
    [/seitheb|lateral/, { schultern: 1 }],
    [/bizeps|curl/, { bizeps: 1 }],
    [/trizeps|dips|french/, { trizeps: 1 }],
    [/bauch|crunch|plank|sit-?up/, { bauch: 1 }],
    [/rückenstreck|rueckenstreck|hyperext/, { uruecken: 1, gesaess: 0.5 }],
    [/kreuzheben|deadlift/, { uruecken: 1, gesaess: 1, beinbeuger: 0.5 }],
    [/beinbeuger|leg curl/, { beinbeuger: 1 }],
    [/leg ext|beinstreck/, { quadrizeps: 1 }],
    [/beinpresse|kniebeug|squat|ausfallschr/, { quadrizeps: 1, gesaess: 0.5, beinbeuger: 0.3 }],
    [/adductor|adduk/, { adduktoren: 1 }],
    [/abductor|abduk|hip thrust|gesäß|gesaess/, { gesaess: 1 }],
    [/wade|calf/, { waden: 1 }]
  ];
  var NAMES = { brust: 'Brust', ruecken: 'Oberer Rücken & Lat', uruecken: 'Unterer Rücken', schultern: 'Schultern (vorn/seitlich)', hschulter: 'Hintere Schulter',
    bizeps: 'Bizeps', trizeps: 'Trizeps', bauch: 'Bauch', quadrizeps: 'Oberschenkel vorn', beinbeuger: 'Oberschenkel hinten', gesaess: 'Gesäß & Abduktoren', adduktoren: 'Adduktoren', waden: 'Waden' };
  var GROUPS = [['Brust', ['brust']], ['Rücken', ['ruecken', 'uruecken']], ['Schultern', ['schultern', 'hschulter']], ['Arme', ['bizeps', 'trizeps']], ['Rumpf', ['bauch']], ['Beine', ['quadrizeps', 'beinbeuger', 'gesaess', 'adduktoren', 'waden']]];
  var WEEK_TARGET = 10; // Richtwert harte Sätze je Muskelgruppe und Woche
  var STAGES = [[0, 'Start'], [5, 'Aufbau'], [12, 'Fortschritt'], [25, 'Stark'], [40, 'Elite']];
  var cache = {};
  function musclesOf(ex) {
    if (!ex) return {};
    if (cache[ex.id]) return cache[ex.id];
    var n = ex.name.toLowerCase(), m = {};
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(n)) { m = RULES[i][1]; break; }
    return (cache[ex.id] = m);
  }

  /* ---------- Hilfen ---------- */
  function st() { return T.state(); }
  function d2t(iso) { return new Date(iso + 'T12:00:00').getTime(); }
  function todayT() { return d2t(T.today()); }
  function fmtKg(n) { return T.fmtKg(Math.round(n * 10) / 10); }
  function fmtInt(n) { return Math.round(n).toLocaleString('de-DE'); }
  function esc(s) { return T.esc(s); }
  function allEntries() { var out = []; st().sessions.forEach(function (s) { s.entries.forEach(function (e) { out.push({ date: s.date, t: d2t(s.date), e: e, ex: T.exById(e.exId) }); }); }); return out; }
  function setsOf(e) { return (e.reps || []).filter(function (r) { return r !== null && r !== undefined; }).length; }
  function volOf(e) { return (e.kg || 0) * (e.reps || []).reduce(function (a, b) { return a + (b || 0); }, 0); }

  /* ---------- Kennzahlen ---------- */
  function muscleLoad(fromT) {
    var load = {}, last = {};
    allEntries().forEach(function (x) {
      var m = musclesOf(x.ex);
      Object.keys(m).forEach(function (k) {
        if (x.t >= fromT) load[k] = (load[k] || 0) + setsOf(x.e) * m[k];
        if (m[k] >= 0.5 && (!last[k] || x.t > last[k])) last[k] = x.t;
      });
    });
    return { load: load, last: last };
  }
  function strengthIndex(untilT) { // Summe der besten geschätzten 1RM je Übung bis zu einem Zeitpunkt
    var best = {};
    allEntries().forEach(function (x) { if (untilT && x.t > untilT) return; var r = T.rmOf(x.e); if (r > (best[x.e.exId] || 0)) best[x.e.exId] = r; });
    return Object.keys(best).reduce(function (a, k) { return a + best[k]; }, 0);
  }
  function level(totalVol) { // Level n braucht 5.000 kg × n(n+1)/2 Gesamtvolumen
    var n = Math.floor((Math.sqrt(1 + 8 * totalVol / 5000) - 1) / 2);
    var cur = 5000 * n * (n + 1) / 2, next = 5000 * (n + 1) * (n + 2) / 2;
    return { lv: n + 1, frac: (totalVol - cur) / (next - cur), rest: next - totalVol };
  }
  function exStats(exId) {
    var list = T.entriesFor(exId).map(function (x) { return { date: x.date, rm: T.rmOf(x) }; }).filter(function (x) { return x.rm > 0; });
    if (!list.length) return null;
    var first = list[0].rm, best = 0; list.forEach(function (x) { best = Math.max(best, x.rm); });
    var pct = first ? (best - first) / first * 100 : 0;
    var si = 0; for (var i = 0; i < STAGES.length; i++) if (pct >= STAGES[i][0]) si = i;
    var nextNeed = si < STAGES.length - 1 ? first * (1 + STAGES[si + 1][0] / 100) - best : 0;
    // Plateau: die letzten 3 Einträge liegen nicht über dem Bestwert davor
    var plateau = false;
    if (list.length >= 4) { var before = 0; list.slice(0, -3).forEach(function (x) { before = Math.max(before, x.rm); }); plateau = list.slice(-3).every(function (x) { return x.rm <= before + 0.05; }); }
    return { list: list, first: first, best: best, last: list[list.length - 1].rm, pct: pct, stage: si, nextNeed: nextNeed, plateau: plateau };
  }

  /* ---------- Muskelkarte (SVG, eigene Formen) ---------- */
  function bodySVG(color, labelFn) {
    var base = '#242428', s = '';
    function sh(tag, attrs, m) {
      var a = Object.keys(attrs).map(function (k) { return k + '="' + attrs[k] + '"'; }).join(' ');
      if (m) return '<' + tag + ' ' + a + ' class="mus" data-m="' + m + '" fill="' + color(m) + '"><title>' + esc(labelFn(m)) + '</title></' + tag + '>';
      return '<' + tag + ' ' + a + ' fill="' + base + '"/>';
    }
    function figure(cx, back) {
      var o = '';
      // Grundform
      o += sh('circle', { cx: cx, cy: 26, r: 15 });
      o += sh('rect', { x: cx - 6, y: 38, width: 12, height: 12, rx: 4 });
      o += sh('rect', { x: cx - 30, y: 52, width: 60, height: 96, rx: 22 });
      o += sh('rect', { x: cx - 46, y: 58, width: 15, height: 96, rx: 7.5 });
      o += sh('rect', { x: cx + 31, y: 58, width: 15, height: 96, rx: 7.5 });
      o += sh('rect', { x: cx - 25, y: 146, width: 23, height: 140, rx: 11 });
      o += sh('rect', { x: cx + 2, y: 146, width: 23, height: 140, rx: 11 });
      if (!back) {
        o += sh('ellipse', { cx: cx - 30, cy: 66, rx: 12, ry: 11 }, 'schultern') + sh('ellipse', { cx: cx + 30, cy: 66, rx: 12, ry: 11 }, 'schultern');
        o += sh('path', { d: 'M' + (cx - 2) + ' 62 Q' + (cx - 26) + ' 60 ' + (cx - 25) + ' 80 Q' + (cx - 14) + ' 94 ' + (cx - 2) + ' 88 Z' }, 'brust');
        o += sh('path', { d: 'M' + (cx + 2) + ' 62 Q' + (cx + 26) + ' 60 ' + (cx + 25) + ' 80 Q' + (cx + 14) + ' 94 ' + (cx + 2) + ' 88 Z' }, 'brust');
        o += sh('ellipse', { cx: cx - 38.5, cy: 96, rx: 6.5, ry: 15 }, 'bizeps') + sh('ellipse', { cx: cx + 38.5, cy: 96, rx: 6.5, ry: 15 }, 'bizeps');
        o += sh('rect', { x: cx - 11, y: 94, width: 22, height: 48, rx: 8 }, 'bauch');
        o += sh('ellipse', { cx: cx - 14, cy: 196, rx: 10, ry: 32 }, 'quadrizeps') + sh('ellipse', { cx: cx + 14, cy: 196, rx: 10, ry: 32 }, 'quadrizeps');
        o += sh('ellipse', { cx: cx - 5, cy: 178, rx: 4, ry: 17 }, 'adduktoren') + sh('ellipse', { cx: cx + 5, cy: 178, rx: 4, ry: 17 }, 'adduktoren');
        o += sh('ellipse', { cx: cx - 14, cy: 256, rx: 6.5, ry: 20 }, 'waden') + sh('ellipse', { cx: cx + 14, cy: 256, rx: 6.5, ry: 20 }, 'waden');
      } else {
        o += sh('ellipse', { cx: cx - 30, cy: 66, rx: 12, ry: 11 }, 'hschulter') + sh('ellipse', { cx: cx + 30, cy: 66, rx: 12, ry: 11 }, 'hschulter');
        o += sh('path', { d: 'M' + cx + ' 50 L' + (cx + 20) + ' 62 L' + (cx + 22) + ' 104 Q' + cx + ' 116 ' + (cx - 22) + ' 104 L' + (cx - 20) + ' 62 Z' }, 'ruecken');
        o += sh('ellipse', { cx: cx - 38.5, cy: 96, rx: 6.5, ry: 15 }, 'trizeps') + sh('ellipse', { cx: cx + 38.5, cy: 96, rx: 6.5, ry: 15 }, 'trizeps');
        o += sh('rect', { x: cx - 11, y: 112, width: 22, height: 30, rx: 8 }, 'uruecken');
        o += sh('ellipse', { cx: cx - 12, cy: 160, rx: 12.5, ry: 13 }, 'gesaess') + sh('ellipse', { cx: cx + 12, cy: 160, rx: 12.5, ry: 13 }, 'gesaess');
        o += sh('ellipse', { cx: cx - 14, cy: 204, rx: 9.5, ry: 26 }, 'beinbeuger') + sh('ellipse', { cx: cx + 14, cy: 204, rx: 9.5, ry: 26 }, 'beinbeuger');
        o += sh('ellipse', { cx: cx - 14, cy: 254, rx: 8, ry: 22 }, 'waden') + sh('ellipse', { cx: cx + 14, cy: 254, rx: 8, ry: 22 }, 'waden');
      }
      return o;
    }
    s = '<svg viewBox="0 0 320 300" class="body" role="img" aria-label="Muskelkarte vorn und hinten">' + figure(80, false) + figure(240, true) +
      '<text x="80" y="298" text-anchor="middle">vorn</text><text x="240" y="298" text-anchor="middle">hinten</text></svg>';
    return s;
  }
  function heat(v, max) { // 0 → Grundfarbe, 1 → voller Verlauf
    if (!v) return '#3a3a3c';
    var t = Math.min(1, v / max), a = [86, 120, 40], b = [228, 255, 58], c = [46, 240, 160];
    var col = t < 0.5 ? mix(a, b, t * 2) : mix(b, c, (t - 0.5) * 2);
    return 'rgb(' + col.join(',') + ')';
  }
  function mix(a, b, t) { return a.map(function (x, i) { return Math.round(x + (b[i] - x) * t); }); }
  var REC = { rest: ['#ff6961', 'erholt sich'], soon: ['#ffb340', 'fast bereit'], ready: ['#2ef0a0', 'bereit'], none: ['#3a3a3c', 'noch kein Training'] };
  function recState(lastT) { if (!lastT) return 'none'; var d = Math.round((todayT() - lastT) / DAY); return d <= 1 ? 'rest' : d === 2 ? 'soon' : 'ready'; }

  /* ---------- Darstellung ---------- */
  var mapMode = 'load', range = null;
  function render() {
    T = window.Tagebuch; var box = $('#vl-ov'); if (!box || !T) return;
    var now = todayT(), ent = allEntries();
    if (range === null) range = ent.some(function (x) { return x.t > now - 7 * DAY; }) ? 7 : ent.some(function (x) { return x.t > now - 30 * DAY; }) ? 30 : 0;
    var fromT = range ? now - (range - 1) * DAY : 0;
    var ml = muscleLoad(fromT), maxL = Math.max.apply(null, [1].concat(Object.keys(ml.load).map(function (k) { return ml.load[k]; })));
    var totalVol = ent.reduce(function (a, x) { return a + volOf(x.e); }, 0);
    var lv = level(totalVol), si = strengthIndex(), si30 = strengthIndex(now - 30 * DAY);
    var html = '';

    // Level + Stärke-Index
    var C = 2 * Math.PI * 34;
    html += '<div class="card lvcard"><div class="lvring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" fill="none" stroke="#3a3a3c" stroke-width="8"/>' +
      '<circle cx="40" cy="40" r="34" fill="none" stroke="url(#lvg)" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - lv.frac)).toFixed(1) + '" transform="rotate(-90 40 40)"/>' +
      '<defs><linearGradient id="lvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4ff3a"/><stop offset="1" stop-color="#2ef0a0"/></linearGradient></defs></svg><b>' + lv.lv + '</b></div>' +
      '<div class="lvtxt"><span class="kicker">Level ' + lv.lv + '</span><b>' + fmtInt(totalVol) + ' kg</b><span class="muted small">bewegt insgesamt · noch ' + fmtInt(lv.rest) + ' kg bis Level ' + (lv.lv + 1) + '</span></div></div>';
    html += '<div class="card"><div class="kicker">Stärke-Index</div><div class="hero"><b>' + fmtInt(si) + '</b><span>Summe deiner besten 1RM</span></div>' +
      (si30 && si > si30 ? '<span class="delta up">▲ +' + fmtKg((si - si30) / si30 * 100) + ' % in 30 Tagen</span>' : '<span class="delta flat">± 0 % in 30 Tagen</span>') + '</div>';

    // Muskelkarte
    html += '<div class="card"><div class="cardhead"><h2>Muskelkarte</h2><div class="seg mini" id="ov-map"><button data-k="load"' + (mapMode === 'load' ? ' class="on"' : '') + '>Belastung</button><button data-k="rec"' + (mapMode === 'rec' ? ' class="on"' : '') + '>Erholung</button></div></div>';
    if (mapMode === 'load') {
      html += '<div class="seg mini" id="ov-range"><button data-r="7"' + (range === 7 ? ' class="on"' : '') + '>7 Tage</button><button data-r="30"' + (range === 30 ? ' class="on"' : '') + '>30 Tage</button><button data-r="0"' + (range === 0 ? ' class="on"' : '') + '>Alles</button></div>';
      html += bodySVG(function (m) { return heat(ml.load[m], maxL); }, function (m) { return NAMES[m] + ': ' + fmtKg(ml.load[m] || 0) + ' Sätze'; });
      html += '<div class="legend"><span>wenig</span><i class="lgrad"></i><span>viel</span></div>';
    } else {
      html += bodySVG(function (m) { return REC[recState(ml.last[m])][0]; }, function (m) { return NAMES[m] + ': ' + REC[recState(ml.last[m])][1]; });
      html += '<div class="legend">' + ['ready', 'soon', 'rest', 'none'].map(function (k) { return '<span><i class="dot" style="background:' + REC[k][0] + '"></i>' + REC[k][1] + '</span>'; }).join('') + '</div>';
    }
    html += '<div id="ov-pick" class="pick muted small">Tippe auf einen Muskel.</div></div>';

    // Balance (Radar) + Wochenziele
    var gl = GROUPS.map(function (g) { return g[1].reduce(function (a, k) { return a + (ml.load[k] || 0); }, 0); });
    html += '<div class="card"><h2>Balance</h2><p class="muted small" style="margin:-4px 0 6px">Sätze je Körperbereich · ' + (range ? 'letzte ' + range + ' Tage' : 'gesamt') + '</p>' + radar(gl) + balanceHint(gl) + '</div>';
    var wk = muscleLoad(now - 6 * DAY).load;
    html += '<div class="card"><h2>Wochenziel</h2><p class="muted small" style="margin:-4px 0 8px">Richtwert ' + WEEK_TARGET + ' Sätze je Bereich in 7 Tagen</p>' +
      GROUPS.map(function (g) {
        var v = g[1].reduce(function (a, k) { return a + (wk[k] || 0); }, 0), f = Math.min(1, v / WEEK_TARGET);
        return '<div class="goal"><span>' + g[0] + '</span><div class="bar"><i style="width:' + (f * 100).toFixed(0) + '%"></i></div><b>' + fmtKg(v) + '</b></div>';
      }).join('') + '</div>';

    // Konsistenz-Heatmap
    html += '<div class="card"><h2>Konsistenz</h2>' + heatmap() + '</div>';

    // Entwicklungsstufen & Trends
    var rows = st().exercises.filter(function (e) { return Object.keys(musclesOf(e)).length; }).map(function (e) { return { e: e, s: exStats(e.id) }; }).filter(function (r) { return r.s; });
    rows.sort(function (a, b) { return b.s.pct - a.s.pct; });
    html += '<div class="card"><h2>Entwicklung je Übung</h2><p class="muted small" style="margin:-4px 0 6px">Stufen nach Zuwachs des geschätzten 1RM seit Beginn: ' + STAGES.map(function (x) { return x[1]; }).join(' → ') + '</p>' +
      rows.map(function (r) {
        return '<button class="trend" data-ex="' + r.e.id + '"><span class="tname">' + esc(r.e.name) + (r.s.plateau ? ' <span class="badge warn">Plateau</span>' : '') + '</span>' +
          spark(r.s.list) + '<span class="tpct ' + (r.s.pct > 0.05 ? 'up' : '') + '">' + (r.s.pct > 0.05 ? '+' : '±') + fmtKg(r.s.pct) + ' %</span>' +
          '<span class="stage s' + r.s.stage + '">' + STAGES[r.s.stage][1] + '</span></button>';
      }).join('') + '</div>';
    box.innerHTML = html;

    // Interaktion
    box.querySelectorAll('#ov-map button').forEach(function (b) { b.onclick = function () { mapMode = b.dataset.k; render(); }; });
    box.querySelectorAll('#ov-range button').forEach(function (b) { b.onclick = function () { range = +b.dataset.r; render(); }; });
    box.querySelectorAll('.mus').forEach(function (p) {
      p.addEventListener('click', function () {
        var m = p.dataset.m, exs = st().exercises.filter(function (e) { return musclesOf(e)[m]; }).map(function (e) { return e.name; });
        var txt = mapMode === 'load' ? fmtKg(ml.load[m] || 0) + ' Sätze' : REC[recState(ml.last[m])][1] + (ml.last[m] ? ' · zuletzt ' + T.fmtShort(new Date(ml.last[m]).toISOString().slice(0, 10)) : '');
        $('#ov-pick').innerHTML = '<b>' + esc(NAMES[m]) + '</b> · ' + txt + (exs.length ? '<br>' + esc(exs.join(' · ')) : '');
        box.querySelectorAll('.mus.sel').forEach(function (x) { x.classList.remove('sel'); });
        box.querySelectorAll('.mus[data-m="' + m + '"]').forEach(function (x) { x.classList.add('sel'); });
        try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { }
      });
    });
    box.querySelectorAll('.trend').forEach(function (b) { b.onclick = function () { T.openExercise(b.dataset.ex); }; });
  }
  function radar(vals) {
    var n = vals.length, cx = 150, cy = 118, R = 88, mx = Math.max.apply(null, vals.concat([1]));
    var pt = function (i, r) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    var s = '<svg viewBox="0 0 300 240" class="radar" role="img" aria-label="Balance der Körperbereiche">';
    [0.33, 0.66, 1].forEach(function (f) { s += '<polygon points="' + vals.map(function (_, i) { return pt(i, R * f).join(','); }).join(' ') + '" fill="none" stroke="rgba(235,235,245,.12)"/>'; });
    vals.forEach(function (_, i) { var p = pt(i, R); s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0] + '" y2="' + p[1] + '" stroke="rgba(235,235,245,.1)"/>'; });
    s += '<defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4ff3a"/><stop offset="1" stop-color="#2ef0a0"/></linearGradient></defs>';
    s += '<polygon points="' + vals.map(function (v, i) { return pt(i, R * Math.max(0.04, v / mx)).join(','); }).join(' ') + '" fill="url(#rg)" fill-opacity=".28" stroke="url(#rg)" stroke-width="2.5" stroke-linejoin="round"/>';
    vals.forEach(function (v, i) { var p = pt(i, R * Math.max(0.04, v / mx)); s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="#2ef0a0"/>'; var l = pt(i, R + 18); s += '<text x="' + l[0] + '" y="' + (l[1] + 4) + '" text-anchor="middle">' + GROUPS[i][0] + ' ' + fmtKg(v) + '</text>'; });
    return s + '</svg>';
  }
  function balanceHint(gl) {
    var push = gl[0] + gl[2] * 0.5, pull = gl[1] + gl[2] * 0.5, legs = gl[5], upper = gl[0] + gl[1] + gl[2] + gl[3];
    var tips = [];
    if (push + pull > 0) { var r = pull / Math.max(0.1, push); if (r < 0.8) tips.push('Mehr Zug als Druck einplanen (Rücken/hintere Schulter) – gut für die Haltung.'); else if (r > 1.6) tips.push('Zug überwiegt deutlich – Brust und Schultern nicht vergessen.'); }
    if (upper > 0 && legs < upper * 0.35) tips.push('Beine kommen im Verhältnis zu kurz.');
    if (!gl[4]) tips.push('Rumpf (Bauch) wurde in diesem Zeitraum nicht trainiert.');
    return '<p class="tip">' + (tips.length ? tips[0] : 'Gute Balance zwischen den Bereichen. Weiter so.') + '</p>';
  }
  function heatmap() {
    var vol = {}; allEntries().forEach(function (x) { vol[x.date] = (vol[x.date] || 0) + volOf(x.e); });
    var weeks = 18, end = new Date(todayT()), dow = (end.getDay() + 6) % 7, start = new Date(end.getTime() - (dow + (weeks - 1) * 7) * DAY);
    var mx = Math.max.apply(null, [1].concat(Object.keys(vol).map(function (k) { return vol[k]; })));
    var cs = 15, g = 3, s = '<svg viewBox="0 0 ' + (weeks * (cs + g) + 22) + ' ' + (7 * (cs + g) + 16) + '" class="hm" role="img" aria-label="Trainingstage der letzten 18 Wochen">', days = 0, months = {};
    ['Mo', '', 'Mi', '', 'Fr', '', 'So'].forEach(function (l, i) { if (l) s += '<text x="0" y="' + (i * (cs + g) + 11) + '">' + l + '</text>'; });
    for (var w = 0; w < weeks; w++) for (var d = 0; d < 7; d++) {
      var t = new Date(start.getTime() + (w * 7 + d) * DAY); var iso = new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
      if (t.getTime() > end.getTime() + DAY / 2) continue;
      var v = vol[iso] || 0; if (v) days++;
      if (d === 0 && t.getDate() <= 7) s += '<text x="' + (22 + w * (cs + g)) + '" y="' + (7 * (cs + g) + 12) + '">' + ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'][t.getMonth()] + '</text>';
      s += '<rect x="' + (22 + w * (cs + g)) + '" y="' + (d * (cs + g)) + '" width="' + cs + '" height="' + cs + '" rx="4" fill="' + (v ? heat(v, mx) : '#2c2c2e') + '"><title>' + T.fmtDate(iso) + (v ? ': ' + fmtInt(v) + ' kg' : '') + '</title></rect>';
    }
    return s + '</svg><p class="muted small" style="margin:6px 0 0">' + days + ' Trainingstage in 18 Wochen</p>';
  }
  function spark(list) {
    var pts = list.slice(-8), W = 70, H = 26, mn = Infinity, mx = -Infinity;
    pts.forEach(function (p) { mn = Math.min(mn, p.rm); mx = Math.max(mx, p.rm); }); if (mx === mn) { mx += 1; mn -= 1; }
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + (pts.length === 1 ? W / 2 : i * W / (pts.length - 1)).toFixed(1) + ' ' + (H - 3 - (p.rm - mn) / (mx - mn) * (H - 6)).toFixed(1); }).join(' ');
    return '<svg class="spark" preserveAspectRatio="none" viewBox="-3 0 ' + (W + 6) + ' ' + H + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#2ef0a0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
      (pts.length === 1 ? '<circle cx="' + W / 2 + '" cy="' + H / 2 + '" r="2.5" fill="#2ef0a0"/>' : '') + '</svg>';
  }
  function stageCard(exId) {
    T = window.Tagebuch; var s = exStats(exId); if (!s) return '';
    var next = s.stage < STAGES.length - 1 ? STAGES[s.stage + 1] : null;
    return '<div class="card"><h2>Entwicklungsstufe</h2><div class="stages">' + STAGES.map(function (x, i) { return '<div class="' + (i < s.stage ? 'done' : i === s.stage ? 'cur' : '') + '"><i></i><span>' + x[1] + '</span></div>'; }).join('') + '</div>' +
      '<p class="muted small" style="margin:10px 0 0">1RM ' + fmtKg(s.first) + ' → ' + fmtKg(s.best) + ' kg (' + (s.pct >= 0 ? '+' : '') + fmtKg(s.pct) + ' %). ' +
      (next ? 'Noch <b style="color:var(--fg)">' + fmtKg(Math.max(0, s.nextNeed)) + ' kg</b> 1RM bis „' + next[1] + '“.' : 'Höchste Stufe erreicht.') +
      (s.plateau ? '<br><span style="color:var(--p1)">Plateau: drei Trainings ohne neuen Bestwert. Tipp: 2 Wochen einen Satz mehr oder −10 % Gewicht und sauber neu aufbauen.</span>' : '') + '</p></div>';
  }
  window.Insights = { render: render, stageCard: stageCard, musclesOf: musclesOf, exStats: exStats };
})();
