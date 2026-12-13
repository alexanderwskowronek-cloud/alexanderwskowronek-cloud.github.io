/* Satzwerk (Arbeitstitel) – Trainingstagebuch. Vanilla JS, Daten nur lokal (localStorage). */
(function () {
  'use strict';
  var KEY = 'tagebuch.v1';
  var APP = 'Satzwerk'; // Arbeitstitel (EV-261212-HQ-2); Tausch: tools/rename.sh
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var state;

  /* ---------- Hilfen ---------- */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function fmtDate(iso) { var p = iso.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
  function fmtShort(iso) { var p = iso.split('-'); return p[2] + '.' + p[1] + '.'; }
  function num(v) { if (v === '' || v === null || v === undefined) return null; var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
  function fmtKg(n) { if (n === null || n === undefined) return '–'; return (Math.round(n * 100) / 100).toString().replace('.', ','); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.add('hidden'); }, 2600); }
  function exById(id) { for (var i = 0; i < state.exercises.length; i++) if (state.exercises[i].id === id) return state.exercises[i]; return null; }
  function planById(id) { for (var i = 0; i < state.plans.length; i++) if (state.plans[i].id === id) return state.plans[i]; return null; }
  function exByName(name) { name = String(name).trim().toLowerCase(); for (var i = 0; i < state.exercises.length; i++) if (state.exercises[i].name.toLowerCase() === name) return state.exercises[i]; return null; }

  /* ---------- Speicher ---------- */
  function fromVorlage() {
    var V = window.VORLAGE;
    var s = { v: 1, exercises: [], plans: [], sessions: [], draft: null,
      settings: { sets: 2, target: 10, step: 2.5, rest: 90 },
      vorlage: { quelle: V.quelle, gelesen: V.gelesen, importiert: new Date().toISOString() } };
    s.exercises = V.exercises.map(function (e) { return { id: e.id, name: e.name, startKg: e.startKg }; });
    s.plans = V.plans.map(function (p) { return { id: p.id, day: p.day, name: p.name, items: p.items.map(function (i) { return { exId: i.exId, kg: i.kg, tabWdh: i.tabWdh }; }) }; });
    var byDate = {};
    V.history.forEach(function (h) {
      if (!byDate[h.date]) { byDate[h.date] = { id: 't' + h.date, date: h.date, planId: null, src: 'tabelle', entries: [] }; }
      byDate[h.date].entries.push({ exId: h.exId, kg: h.kg, reps: h.reps === null ? [] : [h.reps], lastOnly: true });
    });
    s.sessions = Object.keys(byDate).sort().map(function (k) { return byDate[k]; });
    return s;
  }
  function load() {
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
    if (!state || !state.exercises) { state = fromVorlage(); save(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('Speichern fehlgeschlagen – Speicher voll?'); }
  }

  /* ---------- Auswertung ---------- */
  function entriesFor(exId) { // [{date, kg, reps[], session, entry}] nach Datum aufsteigend
    var out = [];
    state.sessions.forEach(function (s) { s.entries.forEach(function (e) { if (e.exId === exId) out.push({ date: s.date, kg: e.kg, reps: e.reps || [], lastOnly: e.lastOnly, s: s, e: e }); }); });
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return out;
  }
  function lastFor(exId, beforeDate) {
    var list = entriesFor(exId).filter(function (x) { return !beforeDate || x.date < beforeDate || (x.date === beforeDate && false); });
    return list.length ? list[list.length - 1] : null;
  }
  function suggestion(last) {
    if (!last || last.kg === null || !last.reps.length) return null;
    var t = state.settings.target;
    for (var i = 0; i < last.reps.length; i++) if (last.reps[i] === null || last.reps[i] < t) return null;
    if (!last.kg) return null;
    return last.kg + state.settings.step;
  }
  function e1rm(kg, r) { return kg && r ? kg * (1 + r / 30) : 0; }
  function rmOf(x) { return (x.reps || []).reduce(function (m, r) { return Math.max(m, e1rm(x.kg, r)); }, 0); }
  function fmtDur(sec) { sec = Math.max(0, Math.round(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s2 = sec % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s2).slice(-2); }
  function fmtInt(n) { return Math.round(n).toLocaleString('de-DE'); }
  function sumReps(r) { return r.reduce(function (a, b) { return a + (b || 0); }, 0); }
  function maxReps(r) { return r.reduce(function (a, b) { return Math.max(a, b || 0); }, 0); }

  /* ---------- Navigation ---------- */
  function show(v) {
    $$('.view').forEach(function (el) { el.classList.toggle('active', el.id === 'view-' + v); });
    $$('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
    if (v === 'training') renderTraining();
    if (v === 'verlauf') renderVerlauf();
    if (v === 'plaene') renderPlaene();
    if (v === 'mehr') renderMehr();
    window.scrollTo(0, 0);
  }

  /* ---------- Training ---------- */
  function defaultPlanId() {
    var wd = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][new Date().getDay()];
    for (var i = 0; i < state.plans.length; i++) if (state.plans[i].day === wd) return state.plans[i].id;
    return state.plans.length ? state.plans[0].id : null;
  }
  function newDraft(planId) {
    return { planId: planId, date: today(), sets: state.settings.sets, vals: {} };
  }
  function draft() {
    if (!state.draft || !planById(state.draft.planId)) { state.draft = newDraft(defaultPlanId()); save(); }
    return state.draft;
  }
  function renderTraining() {
    var d = draft();
    var dp = $('#daypick'); dp.innerHTML = '';
    state.plans.forEach(function (p) {
      var b = document.createElement('button'); b.textContent = p.day || p.name; b.className = p.id === d.planId ? 'on' : '';
      b.onclick = function () {
        if (p.id === d.planId) return;
        var filled = Object.keys(d.vals).some(function (k) { return (d.vals[k].done || []).some(Boolean); });
        if (filled && !confirm('Abgehakte Sätze verwerfen und zu „' + (p.day || p.name) + '“ wechseln?')) return;
        state.draft = newDraft(p.id); save(); renderTraining();
      };
      dp.appendChild(b);
    });
    var on = $('.on', dp); if (on) requestAnimationFrame(function () { dp.scrollLeft = on.offsetLeft - dp.offsetLeft - (dp.clientWidth - on.offsetWidth) / 2; });
    $('#tr-date').value = d.date;
    var sel = $('#tr-sets'); sel.innerHTML = '';
    for (var n = 1; n <= 6; n++) { var o = document.createElement('option'); o.value = n; o.textContent = n; if (n === d.sets) o.selected = true; sel.appendChild(o); }
    var plan = planById(d.planId);
    var list = $('#tr-list'); list.innerHTML = '';
    if (!plan) { list.innerHTML = '<p class="muted">Kein Plan vorhanden. Lege unter „Pläne“ einen an.</p>'; return; }
    dp.setAttribute('aria-label', 'Trainingstag');
    var parts = plan.name.split(':');
    $('#tr-title').textContent = plan.day || parts[0];
    $('#tr-sub').textContent = parts.length > 1 ? parts.slice(1).join(':').trim() : '';
    renderWeek();
    var live = document.createElement('div'); live.id = 'live'; live.className = 'live'; list.appendChild(live); updateLive();
    plan.items.forEach(function (it) { list.appendChild(exCard(it, d)); });
  }
  var CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function haptic(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) { } }
  function exCard(it, d) {
    var ex = exById(it.exId) || { id: it.exId, name: '(unbekannt)' };
    var v = d.vals[ex.id] || (d.vals[ex.id] = { kg: '', reps: [], done: [] });
    var last = lastFor(ex.id, d.date);
    var sug = suggestion(last);
    var baseKg = last && last.kg !== null ? last.kg : (it.kg !== null && it.kg !== undefined ? it.kg : ex.startKg);
    if (v.kg === '' && baseKg !== null && baseKg !== undefined) v.kg = fmtKg(baseKg);
    var prevReps = function (s) { if (!last) return null; if (last.lastOnly) return last.reps[0] === undefined ? null : last.reps[0]; return last.reps[s] === undefined ? (last.reps[last.reps.length - 1] || null) : last.reps[s]; };
    // letzter Wert vorbelegt (nicht abgehakt)
    for (var s0 = 0; s0 < d.sets; s0++) if (v.reps[s0] === undefined || v.reps[s0] === null) { var pr0 = prevReps(s0); v.reps[s0] = pr0 !== null ? pr0 : (state.settings.target || 10); }
    var card = document.createElement('div'); card.className = 'ex';
    var lastTxt = last ? ('Zuletzt ' + fmtShort(last.date) + ' · ' + fmtKg(last.kg) + ' kg × ' + (last.reps.length ? last.reps.join(' / ') : '–') + (last.lastOnly ? ' (letzter Satz)' : ''))
      : ('Neu' + (baseKg !== null && baseKg !== undefined ? ' · Start ' + fmtKg(baseKg) + ' kg' : ''));
    var html = '<div class="ex-head"><div><div class="ex-name">' + esc(ex.name) + '</div><div class="last">' + esc(lastTxt) + '</div></div>' +
      (last ? '<button class="take" data-a="take" aria-label="Werte vom letzten Mal übernehmen">Wie zuletzt</button>' : '') + '</div>';
    if (sug !== null) html += '<div class="hint"><span>Ziel geschafft – jetzt ' + fmtKg(sug) + ' kg?</span><button class="take" data-a="sug">+' + fmtKg(state.settings.step) + ' kg</button></div>';
    html += '<div class="kgrow"><button class="step" data-a="minus" aria-label="' + fmtKg(state.settings.step) + ' kg weniger">−</button>' +
      '<div class="kgwrap"><input type="text" inputmode="decimal" data-a="kg" aria-label="Gewicht in kg für ' + esc(ex.name) + '" value="' + esc(v.kg) + '"><span>kg</span></div>' +
      '<button class="step" data-a="plus" aria-label="' + fmtKg(state.settings.step) + ' kg mehr">+</button></div>';
    html += '<div class="sethead"><span>#</span><span>Vorher</span><span style="text-align:center">Wdh.</span><span>✓</span></div>';
    for (var s = 0; s < d.sets; s++) {
      var pr = prevReps(s);
      html += '<div class="setrow' + (v.done[s] ? ' on' : '') + '"><span class="no">' + (s + 1) + '</span>' +
        '<span class="prev">' + (last && pr !== null ? fmtKg(last.kg) + ' × ' + pr : '–') + '</span>' +
        '<div class="reps"><button data-a="rm" data-s="' + s + '" aria-label="Satz ' + (s + 1) + ': eine Wiederholung weniger">−</button><b aria-live="polite">' + v.reps[s] + '</b>' +
        '<button data-a="rp" data-s="' + s + '" aria-label="Satz ' + (s + 1) + ': eine Wiederholung mehr">+</button></div>' +
        '<button class="chk' + (v.done[s] ? ' on' : '') + '" data-a="done" data-s="' + s + '" aria-pressed="' + (v.done[s] ? 'true' : 'false') + '" aria-label="Satz ' + (s + 1) + ' abhaken">' + CHECK_SVG + '</button></div>';
    }
    card.innerHTML = html;
    if (v.done.filter(Boolean).length >= d.sets) card.classList.add('done');
    var kgIn = $('input[data-a="kg"]', card);
    card.addEventListener('input', function (e) { if (e.target.dataset.a === 'kg') { v.kg = e.target.value; save(); updateLive(); } });
    card.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var a = b.dataset.a, step = state.settings.step, si = +b.dataset.s;
      if (a === 'minus' || a === 'plus') {
        var cur = num(kgIn.value) || 0; cur = Math.max(0, Math.round((cur + (a === 'plus' ? step : -step)) * 100) / 100);
        kgIn.value = fmtKg(cur); v.kg = kgIn.value; haptic(8); save(); updateLive();
      } else if (a === 'rm' || a === 'rp') {
        v.reps[si] = Math.max(0, (v.reps[si] || 0) + (a === 'rp' ? 1 : -1));
        b.parentNode.querySelector('b').textContent = v.reps[si]; haptic(6); save(); updateLive();
      } else if (a === 'take' && last) {
        v.kg = fmtKg(last.kg);
        for (var j = 0; j < d.sets; j++) { var p = prevReps(j); if (p !== null) v.reps[j] = p; }
        haptic(10); save(); card.replaceWith(exCard(it, d));
      } else if (a === 'sug') {
        v.kg = fmtKg(sug); haptic(10); save(); card.replaceWith(exCard(it, d));
      } else if (a === 'done') {
        v.done[si] = !v.done[si]; if (!d.start) d.start = Date.now();
        if (v.done[si]) { haptic([14, 40, 22]); timerStart(state.settings.rest); }
        save(); var nc = exCard(it, d); card.replaceWith(nc); updateLive();
        var nb = $('button[data-a="done"][data-s="' + si + '"]', nc); if (nb) nb.focus({ preventScroll: true });
      }
    });
    return card;
  }
  function liveStats(d) {
    var plan = planById(d.planId), sets = 0, vol = 0;
    if (plan) plan.items.forEach(function (it) {
      var v = d.vals[it.exId]; if (!v) return; var kg = num(v.kg) || 0;
      (v.reps || []).slice(0, d.sets).forEach(function (r, i) { if (r !== null && r !== undefined && v.done[i]) { sets++; vol += kg * r; } });
    });
    return { sets: sets, vol: vol, dur: d.start ? (Date.now() - d.start) / 1000 : 0 };
  }
  function updateLive() {
    var el = $('#live'); if (!el || !state.draft) return;
    var st = liveStats(state.draft);
    el.innerHTML = state.draft.start ? '<div class="t"><b>' + fmtDur(st.dur) + '</b><span>Dauer</span></div><div><b>' + fmtInt(st.vol) + '</b><span>kg Volumen</span></div><div><b>' + st.sets + '</b><span>Sätze</span></div>'
      : '<div class="wait">Hake den ersten Satz ab – dann läuft die Uhr.</div>';
  }
  function isoWeek(iso) { var d = new Date(iso + 'T12:00:00'); var day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day + 3); var y = d.getFullYear(); var j = new Date(y, 0, 4); return y + '-' + Math.round(((d - j) / 864e5 - 3 + (j.getDay() + 6) % 7) / 7 + 1); }
  function renderWeek() {
    var dates = {}; state.sessions.forEach(function (s) { dates[s.date] = true; });
    var t = new Date(); var monday = new Date(t); monday.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    var names = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], html = '<div class="week" aria-label="Diese Woche">', cnt = 0;
    for (var i = 0; i < 7; i++) {
      var d = new Date(monday); d.setDate(monday.getDate() + i); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      var iso = d.toISOString().slice(0, 10), on = !!dates[iso]; if (on) cnt++;
      html += '<div class="' + (on ? 'on ' : '') + (iso === today() ? 'today' : '') + '" aria-label="' + names[i] + (on ? ' trainiert' : '') + '"><i></i>' + names[i] + '</div>';
    }
    html += '</div><div style="text-align:right"><div class="num" style="font-family:var(--num);font-size:28px;font-weight:800">' + cnt + '</div><div class="muted small">diese Woche</div></div>';
    $('#weekcard').innerHTML = html;
    // Serie: Wochen in Folge mit Training (bis diese oder letzte Woche)
    var weeks = {}; Object.keys(dates).forEach(function (k) { weeks[isoWeek(k)] = true; });
    var streak = 0, c = new Date(); if (!weeks[isoWeek(today())]) c.setDate(c.getDate() - 7);
    while (true) { var k2 = new Date(c); k2.setMinutes(k2.getMinutes() - k2.getTimezoneOffset()); if (weeks[isoWeek(k2.toISOString().slice(0, 10))]) { streak++; c.setDate(c.getDate() - 7); } else break; }
    var st = $('#streak'); st.textContent = streak ? '🔥 ' + streak + (streak === 1 ? ' Woche' : ' Wochen') : ''; st.classList.toggle('hidden', !streak);
  }
  function saveTraining() {
    var d = draft(); var plan = planById(d.planId);
    var entries = [];
    plan.items.forEach(function (it) {
      var v = d.vals[it.exId]; if (!v) return;
      var reps = (v.reps || []).slice(0, d.sets).filter(function (r, i) { return v.done[i] && r !== null && r !== undefined; });
      if (!reps.length) return;
      entries.push({ exId: it.exId, kg: num(v.kg), reps: reps });
    });
    if (!entries.length) { toast('Hake zuerst mindestens einen Satz ab.'); return; }
    var existing = state.sessions.filter(function (s) { return s.date === d.date && s.planId === d.planId && s.src === 'app'; })[0];
    if (existing && !confirm('Für ' + fmtDate(d.date) + ' gibt es diesen Tag schon. Überschreiben?')) return;
    // Neue Rekorde gegen alle anderen Einträge prüfen
    var prs = [];
    entries.forEach(function (e) {
      var prevKg = 0, prevRm = 0, had = false;
      state.sessions.forEach(function (s) { if (s === existing) return; s.entries.forEach(function (x) { if (x.exId !== e.exId) return; had = true; prevKg = Math.max(prevKg, x.kg || 0); prevRm = Math.max(prevRm, rmOf(x)); }); });
      var name = (exById(e.exId) || {}).name || '?';
      if (!had) return;
      if ((e.kg || 0) > prevKg) prs.push(name + ': schwerstes Gewicht ' + fmtKg(e.kg) + ' kg');
      else if (rmOf(e) > prevRm + 0.05) prs.push(name + ': bestes 1RM ' + fmtKg(Math.round(rmOf(e) * 10) / 10) + ' kg');
    });
    var dur = d.start ? Math.round((Date.now() - d.start) / 1000) : null;
    var vol = 0, nsets = 0;
    entries.forEach(function (e) { e.reps.forEach(function (r) { if (r !== null) { nsets++; vol += (e.kg || 0) * r; } }); });
    if (existing) { existing.entries = entries; existing.dur = dur; }
    else state.sessions.push({ id: uid(), date: d.date, planId: d.planId, src: 'app', entries: entries, dur: dur });
    state.draft = newDraft(d.planId); save();
    timerStop();
    renderTraining();
    showSummary({ plan: plan, date: d.date, dur: dur, vol: vol, sets: nsets, ex: entries.length, prs: prs });
  }

  function showSummary(r) {
    var box = $('#summary');
    $('#sum-body').innerHTML = '<p class="sub">' + esc(r.plan.day || r.plan.name) + ' · ' + fmtDate(r.date) + '</p>' +
      '<div class="prs"><div><b>' + (r.dur ? fmtDur(r.dur) : '–') + '</b><span>Dauer</span></div><div><b>' + fmtInt(r.vol) + '</b><span>kg Volumen</span></div>' +
      '<div><b>' + r.sets + '</b><span>Sätze</span></div><div><b>' + r.ex + '</b><span>Übungen</span></div></div>' +
      (r.prs.length ? '<h2 style="text-align:left;font-size:19px;margin:18px 0 4px">Neue Rekorde</h2><ul class="prlist">' + r.prs.map(function (p) { return '<li><span class="badge">PR</span>' + esc(p) + '</li>'; }).join('') + '</ul>'
        : '<p class="sub" style="margin-top:14px">Keine neuen Rekorde diesmal – Beständigkeit zählt.</p>');
    box.classList.remove('hidden'); haptic([20, 60, 30]);
    setTimeout(function () { $('#sum-ok').focus(); }, 50);
  }

  /* ---------- Verlauf / Diagramm ---------- */
  var metric = 'rm', vlMode = 'ov';
  function renderTrainings() {
    var el = $('#vl-tr'); el.innerHTML = '';
    var list = state.sessions.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    if (!list.length) { el.innerHTML = '<p class="muted">Noch keine Trainings.</p>'; return; }
    list.forEach(function (s) {
      var vol = 0, n = 0;
      s.entries.forEach(function (e) { (e.reps || []).forEach(function (r) { if (r !== null) { n++; vol += (e.kg || 0) * r; } }); });
      var card = document.createElement('div'); card.className = 'card trcard';
      card.innerHTML = '<div class="ex-head"><b>' + fmtDate(s.date) + '</b><span class="muted small">' + (s.src === 'tabelle' ? 'aus Tabelle' : esc((planById(s.planId) || {}).day || 'Training')) + '</span></div>' +
        '<div class="trstats">' + (s.dur ? '<span><b>' + fmtDur(s.dur) + '</b> Dauer</span>' : '') + '<span><b>' + fmtInt(vol) + '</b> kg</span><span><b>' + n + '</b> Sätze</span></div>' +
        '<div class="muted small">' + s.entries.map(function (e) { var x = exById(e.exId); return esc(x ? x.name : '?'); }).join(' · ') + '</div>';
      el.appendChild(card);
    });
  }
  function renderVerlauf() {
    $$('#vl-mode button').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === vlMode); });
    $('#vl-tr').classList.toggle('hidden', vlMode !== 'tr'); $('#vl-ex').classList.toggle('hidden', vlMode !== 'ex'); $('#vl-ov').classList.toggle('hidden', vlMode !== 'ov');
    if (vlMode === 'tr') { renderTrainings(); return; }
    if (vlMode === 'ov') { if (window.Insights) window.Insights.render(); return; }
    var sel = $('#ch-ex'), cur = sel.value;
    sel.innerHTML = '';
    state.exercises.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'de'); }).forEach(function (e) {
      var n = entriesFor(e.id).length;
      var o = document.createElement('option'); o.value = e.id; o.textContent = e.name + (n ? ' (' + n + ')' : ''); sel.appendChild(o);
    });
    if (cur && exById(cur)) sel.value = cur;
    else { var withData = state.exercises.filter(function (e) { return entriesFor(e.id).length; })[0]; if (withData) sel.value = withData.id; }
    drawChart();
  }
  function series(exId) {
    var byDate = {};
    entriesFor(exId).forEach(function (x) {
      var vol = (x.kg || 0) * sumReps(x.reps);
      var p = byDate[x.date] || (byDate[x.date] = { date: x.date, kg: null, reps: 0, vol: 0, rm: null });
      var r1 = rmOf(x); if (r1 && (p.rm === null || r1 > p.rm)) p.rm = Math.round(r1 * 10) / 10;
      if (x.kg !== null && (p.kg === null || x.kg > p.kg)) p.kg = x.kg;
      p.reps = Math.max(p.reps, maxReps(x.reps)); p.vol += vol;
    });
    return Object.keys(byDate).sort().map(function (k) { return byDate[k]; });
  }
  function smooth(pts) { // Catmull-Rom → Bézier
    if (pts.length < 2) return '';
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ',' +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ',' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  }
  function drawChart() {
    var oldSc = $('#stagecard'); if (oldSc) oldSc.remove();
    var exId = $('#ch-ex').value; var pts = series(exId).filter(function (p) { return p[metric] !== null && p[metric] !== 0; });
    var unit = { kg: 'kg', reps: 'Wdh.', vol: 'kg Volumen', rm: 'kg geschätztes 1RM' }[metric];
    var box = $('#chart'), hero = $('#hero');
    if (!pts.length) { hero.innerHTML = ''; box.innerHTML = '<p class="muted">Für diese Übung gibt es noch keine Einträge.</p>'; }
    else {
      var lastV = pts[pts.length - 1][metric], firstV = pts[0][metric];
      var ch = firstV ? (lastV - firstV) / firstV * 100 : 0;
      hero.innerHTML = '<div class="hero"><b>' + fmtKg(Math.round(lastV * 10) / 10) + '</b><span>' + unit + '</span></div>' +
        (pts.length > 1 ? '<span class="delta ' + (ch > 0.05 ? 'up' : ch < -0.05 ? 'down' : 'flat') + '">' + (ch > 0.05 ? '▲ +' : ch < -0.05 ? '▼ ' : '± ') + fmtKg(Math.round(ch * 10) / 10) + ' % seit ' + fmtShort(pts[0].date) + '</span>' : '<span class="delta flat">erster Eintrag</span>');
      var W = 340, H = 190, L = 6, R = 6, T = 26, B = 24;
      var vals = pts.map(function (p) { return p[metric]; });
      // Prognose: lineare Regression über die letzten bis zu 6 Trainings, 4 Wochen voraus (nur 1RM/Gewicht, ab 3 Punkten)
      var prog = null, progLo = null, progHi = null, goalKg = null, goalDate = null;
      if ((metric === 'rm' || metric === 'kg') && pts.length >= 3) {
        var tl = new Date(pts[pts.length - 1].date + 'T12:00:00').getTime();
        var rp = pts.filter(function (p) { return tl - new Date(p.date + 'T12:00:00').getTime() <= 56 * 864e5; }).slice(-6);
        if (rp.length < 3) rp = [];
        var t0 = rp.length ? new Date(rp[0].date + 'T12:00:00').getTime() : 0;
        var xs = rp.map(function (p) { return (new Date(p.date + 'T12:00:00').getTime() - t0) / 864e5; }), ys = rp.map(function (p) { return p[metric]; });
        var mxs = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length, mys = ys.reduce(function (a, b) { return a + b; }, 0) / ys.length;
        var num0 = 0, den = 0; xs.forEach(function (xv, i) { num0 += (xv - mxs) * (ys[i] - mys); den += (xv - mxs) * (xv - mxs); });
        var slope = den ? num0 / den : 0;
        if (rp.length && slope > 0) { var lv0 = vals[vals.length - 1]; prog = lv0 + Math.min(slope * 28 * 0.6, lv0 * 0.08); } // vorsichtig: Zuwächse flachen ab
        if (prog) {
          // Prognoseband: Streuung der Punkte um die Gerade (mind. 2 % des Werts), nach vorn ausgeweitet
          var a0 = mys - slope * mxs, ss = 0; xs.forEach(function (xv, i) { var r = ys[i] - (a0 + slope * xv); ss += r * r; });
          var se = Math.sqrt(ss / Math.max(1, xs.length - 2));
          var spread = Math.max(se * 1.6, prog * 0.02) * 1.5;
          progLo = Math.max(lv0 * 0.97, prog - spread); progHi = prog + spread;
          // Zieldatum: nächste volle 5 kg über dem bisherigen Bestwert, mit gedämpfter Steigung
          var best0 = Math.max.apply(null, vals), sEff = slope * 0.6;
          goalKg = (Math.floor(best0 / 5) + 1) * 5;
          var dGoal = sEff > 0 ? (goalKg - lv0) / sEff : Infinity;
          if (dGoal > 0 && dGoal <= 182) goalDate = new Date(tl + dGoal * 864e5).toISOString().slice(0, 10); else goalKg = null;
        }
      }
      var allV = prog ? vals.concat([progLo, progHi]) : vals;
      var mn = Math.min.apply(null, allV), mx = Math.max.apply(null, allV);
      if (mn === mx) { mn -= Math.max(1, mn * 0.08); mx += Math.max(1, mx * 0.08); }
      var pad = (mx - mn) * 0.18; mn -= pad; mx += pad;
      var nSl = pts.length + (prog ? 1 : 0); var x = function (i) { return nSl === 1 ? W / 2 : L + 14 + i * (W - L - R - 28) / (nSl - 1); };
      var y = function (v) { return T + (H - T - B) * (1 - (v - mn) / (mx - mn)); };
      var xy = pts.map(function (p, i) { return [x(i), y(p[metric])]; });
      var line = smooth(xy);
      var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Verlauf ' + unit + '">' +
        '<defs><linearGradient id="cl" x1="0" x2="1"><stop offset="0" stop-color="#e4ff3a"/><stop offset="1" stop-color="#2ef0a0"/></linearGradient>' +
        '<linearGradient id="ca" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2ef0a0" stop-opacity=".35"/><stop offset="1" stop-color="#2ef0a0" stop-opacity="0"/></linearGradient></defs>';
      for (var g = 0; g < 3; g++) { var gy = T + (H - T - B) * g / 2; svg += '<line x1="0" x2="' + W + '" y1="' + gy + '" y2="' + gy + '" stroke="rgba(235,235,245,.1)"/>'; }
      if (line) {
        svg += '<path d="' + line + ' L' + xy[xy.length - 1][0].toFixed(1) + ' ' + (H - B) + ' L' + xy[0][0].toFixed(1) + ' ' + (H - B) + ' Z" fill="url(#ca)"/>';
        svg += '<path class="cline" d="' + line + '" fill="none" stroke="url(#cl)" stroke-width="3.5" stroke-linecap="round"/>';
      }
      if (prog) {
        var lp = xy[xy.length - 1], pp = [x(pts.length), y(prog)];
        svg += '<path d="M' + lp[0].toFixed(1) + ' ' + lp[1].toFixed(1) + ' L' + pp[0].toFixed(1) + ' ' + y(progHi).toFixed(1) + ' L' + pp[0].toFixed(1) + ' ' + y(progLo).toFixed(1) + ' Z" fill="#2ef0a0" fill-opacity=".14"/>';
        svg += '<path d="M' + lp[0].toFixed(1) + ' ' + lp[1].toFixed(1) + ' L' + pp[0].toFixed(1) + ' ' + pp[1].toFixed(1) + '" stroke="#2ef0a0" stroke-width="2.5" stroke-dasharray="4 6" stroke-linecap="round" opacity=".8"/>';
        svg += '<circle cx="' + pp[0] + '" cy="' + pp[1] + '" r="5" fill="#1c1c1e" stroke="#2ef0a0" stroke-width="2"/>';
        svg += '<text class="lbl" x="' + pp[0] + '" y="' + (pp[1] - 11) + '" text-anchor="end">≈' + fmtKg(Math.round(prog * 10) / 10) + ' in 4 Wo.</text>';
      }
      var maxI = vals.indexOf(Math.max.apply(null, vals)), step = Math.ceil(pts.length / 5);
      xy.forEach(function (p, i) {
        var isLast = i === xy.length - 1;
        svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (isLast ? 6 : 4) + '" fill="' + (isLast ? '#fff' : '#2ef0a0') + '" stroke="#1c1c1e" stroke-width="2"/>';
        if (i === maxI || isLast || pts.length <= 6) svg += '<text class="lbl" x="' + p[0] + '" y="' + (p[1] - 11) + '" text-anchor="middle">' + fmtKg(Math.round(vals[i] * 10) / 10) + '</text>';
        if (i % step === 0 || isLast) svg += '<text x="' + p[0] + '" y="' + (H - 4) + '" text-anchor="middle">' + fmtShort(pts[i].date) + '</text>';
      });
      box.innerHTML = svg + '</svg>' + (prog ? '<p class="muted small" style="margin:6px 2px 0">Gestrichelt: vorsichtige Prognose – in 4 Wochen etwa <b style="color:var(--fg)">' + fmtKg(Math.round(prog * 10) / 10) + ' ' + (metric === 'rm' ? 'kg 1RM' : 'kg') + '</b>, Band ' + fmtKg(Math.round(progLo * 10) / 10) + '–' + fmtKg(Math.round(progHi * 10) / 10) + '.' + (goalKg ? '<br>Ziel <b style="color:var(--fg)">' + fmtKg(goalKg) + ' kg</b> bei diesem Tempo etwa am <b style="color:var(--fg)">' + fmtDate(goalDate) + '</b>.' : '') + '</p>' : (pts.length < 3 && (metric === 'rm' || metric === 'kg') ? '<p class="muted small" style="margin:6px 2px 0">Ab drei Trainings zeigt die Kurve eine Prognose.</p>' : ''));
      var cl = $('.cline', box);
      if (cl && cl.getTotalLength && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        var len = cl.getTotalLength(); cl.style.strokeDasharray = len; cl.style.strokeDashoffset = len;
        cl.getBoundingClientRect(); cl.style.transition = 'stroke-dashoffset .8s cubic-bezier(.3,.8,.3,1)'; cl.style.strokeDashoffset = '0';
      }
    }
    // Rekorde
    var ent = entriesFor(exId), best = null, bestVol = null, bestReps = null, bestRm = null;
    ent.forEach(function (x) {
      if (x.kg !== null && (!best || x.kg > best.kg || (x.kg === best.kg && maxReps(x.reps) > maxReps(best.reps)))) best = x;
      var vol = (x.kg || 0) * sumReps(x.reps); if (!bestVol || vol > bestVol.v) bestVol = { v: vol, date: x.date };
      var mr = maxReps(x.reps); if (!bestReps || mr > bestReps.v) bestReps = { v: mr, date: x.date };
      var rm = rmOf(x); if (!bestRm || rm > bestRm.v) bestRm = { v: rm, date: x.date };
    });
    $('#pr').innerHTML = ent.length ? '<h2>Bestleistungen</h2><div class="prs">' +
      '<div><b>' + fmtKg(best ? best.kg : null) + ' kg</b><span>schwerstes Gewicht' + (best ? '<br>' + fmtShort(best.date) + ' · ' + maxReps(best.reps) + ' Wdh.' : '') + '</span></div>' +
      '<div><b>' + fmtKg(Math.round(bestRm.v * 10) / 10) + ' kg</b><span>bestes 1RM (geschätzt)<br>' + fmtShort(bestRm.date) + '</span></div>' +
      '<div><b>' + bestReps.v + '</b><span>meiste Wdh.<br>' + fmtShort(bestReps.date) + '</span></div>' +
      '<div><b>' + fmtKg(Math.round(bestVol.v)) + '</b><span>bestes Volumen<br>' + fmtShort(bestVol.date) + '</span></div></div>' +
      (ent.some(function (x) { return x.lastOnly; }) ? '<p class="muted small">Einträge aus der Tabelle enthalten nur den letzten Satz.</p>' : '')
      : '<p class="muted">Noch keine Rekorde.</p>';
    if (window.Insights) $('#pr').insertAdjacentHTML('afterend', '<div id="stagecard">' + window.Insights.stageCard(exId) + '</div>');
    // Liste
    var el = $('#ch-entries'); el.innerHTML = '';
    var runMax = 0, prSet = [];
    ent.forEach(function (x) { var r = rmOf(x); if (r > runMax + 0.05) { if (runMax > 0) prSet.push(x); runMax = r; } });
    ent.slice().reverse().forEach(function (x) {
      var row = document.createElement('div'); row.className = 'entry';
      row.innerHTML = '<div><b>' + fmtDate(x.date) + '</b>' + (prSet.indexOf(x) >= 0 ? ' <span class="badge">PR</span>' : '') + ' · ' + fmtKg(x.kg) + ' kg · ' + (x.reps.join(' / ') || '–') + ' Wdh.' +
        '<div class="muted small">' + (x.s.src === 'tabelle' ? 'aus Tabelle (letzter Satz)' : esc((planById(x.s.planId) || {}).day || 'Training')) + '</div></div>' +
        '<button class="del">Löschen</button>';
      $('.del', row).onclick = function () {
        if (!confirm('Eintrag vom ' + fmtDate(x.date) + ' löschen?')) return;
        x.s.entries.splice(x.s.entries.indexOf(x.e), 1);
        if (!x.s.entries.length) state.sessions.splice(state.sessions.indexOf(x.s), 1);
        save(); drawChart();
      };
      el.appendChild(row);
    });
  }

  /* ---------- Pläne ---------- */
  var editId = null;
  function renderPlaene() {
    var list = $('#pl-list'); list.innerHTML = '';
    state.plans.forEach(function (p) {
      var b = document.createElement('button'); b.className = 'btn grow'; b.style.width = '100%'; b.style.justifyContent = 'space-between';
      b.innerHTML = '<span>' + esc(p.name) + '</span><span class="muted">' + p.items.length + '</span>';
      b.onclick = function () { editId = p.id; renderPlanEdit(); };
      list.appendChild(b);
    });
    var add = document.createElement('button'); add.className = 'btn'; add.style.width = '100%'; add.textContent = '+ Neuer Trainingstag';
    add.onclick = function () { var p = { id: uid(), day: 'Neu', name: 'Neuer Tag', items: [] }; state.plans.push(p); save(); editId = p.id; renderPlaene(); };
    list.appendChild(add);
    renderPlanEdit();
  }
  function renderPlanEdit() {
    var box = $('#pl-edit'); var p = planById(editId);
    if (!p) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    var opts = state.exercises.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'de'); })
      .map(function (e) { return '<option value="' + e.id + '">' + esc(e.name) + '</option>'; }).join('');
    box.innerHTML = '<h2>Tag bearbeiten</h2>' +
      '<label class="field">Kurzname (Knopf) <input id="pe-day" value="' + esc(p.day || '') + '"></label>' +
      '<label class="field">Titel <input id="pe-name" value="' + esc(p.name) + '"></label>' +
      '<div id="pe-items"></div>' +
      '<label class="field">Übung hinzufügen <select id="pe-add"><option value="">– auswählen –</option>' + opts + '</select></label>' +
      '<div class="row gap"><label class="field grow">Neue Übung <input id="pe-new" placeholder="Name"></label>' +
      '<label class="field" style="width:90px">Start-kg <input id="pe-newkg" inputmode="decimal"></label></div>' +
      '<button class="btn" id="pe-newbtn" style="width:100%">Neue Übung anlegen und hinzufügen</button>' +
      '<button class="btn primary" id="pe-close" style="width:100%">Fertig</button>' +
      '<button class="btn danger" id="pe-del" style="width:100%">Diesen Tag entfernen</button>';
    var items = $('#pe-items');
    p.items.forEach(function (it, i) {
      var e = exById(it.exId); var r = document.createElement('div'); r.className = 'plitem';
      r.innerHTML = '<span>' + esc(e ? e.name : '?') + '</span><button aria-label="nach oben">↑</button><button aria-label="nach unten">↓</button><button aria-label="entfernen">✕</button>';
      var bs = $$('button', r);
      bs[0].onclick = function () { if (i > 0) { p.items.splice(i - 1, 0, p.items.splice(i, 1)[0]); save(); renderPlanEdit(); } };
      bs[1].onclick = function () { if (i < p.items.length - 1) { p.items.splice(i + 1, 0, p.items.splice(i, 1)[0]); save(); renderPlanEdit(); } };
      bs[2].onclick = function () { p.items.splice(i, 1); save(); renderPlanEdit(); };
      items.appendChild(r);
    });
    $('#pe-day').onchange = function () { p.day = this.value.trim(); save(); renderPlaene(); };
    $('#pe-name').onchange = function () { p.name = this.value.trim() || p.name; save(); renderPlaene(); };
    $('#pe-add').onchange = function () { if (this.value) { p.items.push({ exId: this.value, kg: null }); save(); renderPlanEdit(); } };
    $('#pe-newbtn').onclick = function () {
      var name = $('#pe-new').value.trim(); if (!name) { toast('Bitte einen Namen eingeben.'); return; }
      var e = exByName(name) || { id: uid(), name: name, startKg: num($('#pe-newkg').value) };
      if (!exById(e.id)) state.exercises.push(e);
      p.items.push({ exId: e.id, kg: e.startKg }); save(); renderPlanEdit();
    };
    $('#pe-close').onclick = function () { editId = null; renderPlaene(); };
    $('#pe-del').onclick = function () {
      if (!confirm('Tag „' + p.name + '“ entfernen? Gespeicherte Trainings bleiben erhalten.')) return;
      state.plans.splice(state.plans.indexOf(p), 1); if (state.draft && state.draft.planId === p.id) state.draft = null; editId = null; save(); renderPlaene();
    };
  }

  /* ---------- Mehr: Einstellungen, Export, Import ---------- */
  function renderMehr() {
    var st = state.settings;
    $('#st-sets').value = st.sets; $('#st-target').value = st.target; $('#st-step').value = st.step; $('#st-rest').value = st.rest;
    var nT = state.sessions.filter(function (s) { return s.src === 'app'; }).length;
    $('#vl-info').textContent = 'Eingelesen aus ' + state.vorlage.quelle + ' (' + state.exercises.length + ' Übungen, ' + state.plans.length +
      ' Tage). Gespeicherte Trainings in der App: ' + nT + '.';
  }
  function bindSettings() {
    [['#st-sets', 'sets', 1, 6, true], ['#st-target', 'target', 1, 50, true], ['#st-step', 'step', 0.5, 20, false], ['#st-rest', 'rest', 10, 600, true]].forEach(function (c) {
      $(c[0]).addEventListener('change', function () {
        var v = num(this.value); if (v === null) { this.value = state.settings[c[1]]; return; }
        v = Math.min(c[3], Math.max(c[2], c[4] ? Math.round(v) : v)); this.value = v; state.settings[c[1]] = v;
        if (c[1] === 'sets' && state.draft) state.draft.sets = v;
        save(); toast('Gespeichert');
      });
    });
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function toCSV() {
    var rows = [['Datum', 'Trainingstag', 'Übung', 'kg', 'Satz', 'Wdh.', 'Quelle']];
    state.sessions.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (s) {
      var tag = s.src === 'tabelle' ? '' : ((planById(s.planId) || {}).name || '');
      s.entries.forEach(function (e) {
        var ex = exById(e.exId); var reps = e.reps.length ? e.reps : [null];
        reps.forEach(function (r, i) {
          rows.push([s.date, tag, ex ? ex.name : e.exId, e.kg === null ? '' : fmtKg(e.kg), e.lastOnly ? 'letzter' : String(i + 1), r === null ? '' : String(r), s.src]);
        });
      });
    });
    return '﻿' + rows.map(function (r) { return r.map(function (c) { c = String(c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n');
  }
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    var delim = (text.split('\n')[0].match(/;/g) || []).length >= (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
  }
  function normDate(s) {
    s = s.trim(); var m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[1] + '-' + m[2] + '-' + m[3];
    if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/))) { var y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
    return null;
  }
  function importCSV(text) {
    var rows = parseCSV(text); if (rows.length < 2) throw new Error('Die Datei enthält keine Zeilen.');
    var h = rows[0].map(function (c) { return c.trim().toLowerCase(); });
    var col = function (names) { for (var i = 0; i < h.length; i++) for (var j = 0; j < names.length; j++) if (h[i].indexOf(names[j]) === 0) return i; return -1; };
    var cD = col(['datum', 'date']), cT = col(['trainingstag', 'tag']), cE = col(['übung', 'uebung', 'exercise']), cK = col(['kg', 'gewicht']),
      cR = col(['wdh', 'wiederh', 'reps']), cQ = col(['quelle']);
    if (cD < 0 || cE < 0 || cR < 0) throw new Error('Spalten Datum, Übung und Wdh. werden benötigt.');
    var groups = {}, added = 0, skipped = 0;
    rows.slice(1).forEach(function (r) {
      var date = normDate(r[cD] || ''); var name = (r[cE] || '').trim(); if (!date || !name) return;
      var ex = exByName(name); if (!ex) { ex = { id: uid(), name: name, startKg: null }; state.exercises.push(ex); }
      var src = cQ >= 0 && (r[cQ] || '').trim() === 'tabelle' ? 'tabelle' : 'app';
      var tag = cT >= 0 ? (r[cT] || '').trim() : '';
      var key = date + '|' + tag + '|' + src;
      var g = groups[key] || (groups[key] = { date: date, tag: tag, src: src, ent: {} });
      var e = g.ent[ex.id] || (g.ent[ex.id] = { exId: ex.id, kg: cK >= 0 ? num(r[cK]) : null, reps: [] });
      if (src === 'tabelle') e.lastOnly = true;
      var rep = num(r[cR]); e.reps.push(rep === null ? null : Math.round(rep));
    });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      var plan = state.plans.filter(function (p) { return p.name === g.tag || p.day === g.tag; })[0];
      var entries = Object.keys(g.ent).map(function (id) { return g.ent[id]; }).filter(function (e) {
        var dup = state.sessions.some(function (s) { return s.date === g.date && s.entries.some(function (x) { return x.exId === e.exId; }); });
        if (dup) skipped++; return !dup;
      });
      if (!entries.length) return;
      added += entries.length;
      state.sessions.push({ id: uid(), date: g.date, planId: plan ? plan.id : null, src: g.src, entries: entries });
    });
    save();
    return 'Import fertig: ' + added + ' Einträge neu' + (skipped ? ', ' + skipped + ' schon vorhanden' : '') + '.';
  }
  function importJSON(text) {
    var d = JSON.parse(text);
    if (!d || !Array.isArray(d.exercises) || !Array.isArray(d.sessions) || !Array.isArray(d.plans)) throw new Error('Das ist kein gültiges Backup.');
    if (!confirm('Backup einspielen? Die aktuellen Daten auf diesem Gerät werden dadurch ersetzt (' + d.sessions.length + ' Trainingstage im Backup).')) return 'Abgebrochen.';
    d.draft = null; d.settings = d.settings || state.settings; d.vorlage = d.vorlage || state.vorlage;
    state = d; save();
    return 'Backup eingespielt.';
  }
  function bindData() {
    $('#ex-json').onclick = function () {
      var copy = JSON.parse(JSON.stringify(state)); delete copy.draft; copy.exportiert = new Date().toISOString(); copy.app = APP;
      download(APP.toLowerCase() + '-backup-' + today() + '.json', JSON.stringify(copy, null, 1), 'application/json');
    };
    $('#ex-csv').onclick = function () { download(APP.toLowerCase() + '-' + today() + '.csv', toCSV(), 'text/csv;charset=utf-8'); };
    $('#im-file').onchange = function () {
      var f = this.files[0]; var input = this; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var t = String(rd.result).trim();
          var msg = (/\.json$/i.test(f.name) || t[0] === '{') ? importJSON(t) : importCSV(t);
          toast(msg); renderMehr();
        } catch (e) { alert('Import fehlgeschlagen: ' + e.message); }
        input.value = '';
      };
      rd.readAsText(f, 'utf-8');
    };
    $('#vl-reload').onclick = function () {
      if (!confirm('Tabelle neu einlesen? Pläne, Übungen und Verlauf werden auf den Stand der Tabelle zurückgesetzt. Tipp: vorher ein Backup speichern.')) return;
      var st = state.settings; state = fromVorlage(); state.settings = st; save(); toast('Tabelle neu eingelesen'); renderMehr();
    };
  }

  /* ---------- Pausentimer ---------- */
  var tEnd = 0, tInt = null, audio = null, alerted = false, tTotal = 90;
  function beep() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35].forEach(function (off) {
        var o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.25, audio.currentTime + off); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + off + 0.25);
        o.start(audio.currentTime + off); o.stop(audio.currentTime + off + 0.26);
      });
    } catch (e) { /* kein Ton möglich */ }
  }
  function timerStart(sec) {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { }
    tEnd = Date.now() + sec * 1000; tTotal = sec; alerted = false;
    $('#timer').classList.remove('hidden', 'over'); document.body.classList.add('timing');
    clearInterval(tInt); tInt = setInterval(tick, 250); tick();
  }
  function tick() {
    var left = Math.round((tEnd - Date.now()) / 1000);
    var a = Math.abs(left), txt = (left < 0 ? '+' : '') + Math.floor(a / 60) + ':' + ('0' + (a % 60)).slice(-2);
    $('#timer-t').textContent = left <= 0 && left > -1 ? 'Los!' : txt;
    var frac = Math.max(0, Math.min(1, (tEnd - Date.now()) / 1000 / tTotal));
    $('#ring-fg').setAttribute('stroke-dashoffset', (144.5 * (1 - frac)).toFixed(1));
    if (left <= 0 && !alerted) {
      alerted = true; $('#timer').classList.add('over');
      haptic([300, 150, 300]);
      beep();
    }
    if (left < -120) timerStop();
  }
  function timerStop() { clearInterval(tInt); tInt = null; $('#timer').classList.add('hidden'); document.body.classList.remove('timing'); }

  /* ---------- Start ---------- */
  function init() {
    load();
    $$('.tabs button').forEach(function (b) { b.onclick = function () { show(b.dataset.v); }; });
    $('#tr-date').onchange = function () { draft().date = this.value || today(); save(); renderTraining(); };
    $('#tr-sets').onchange = function () { draft().sets = parseInt(this.value, 10); save(); renderTraining(); };
    $('#tr-save').onclick = saveTraining;
    $('#ch-ex').onchange = drawChart;
    $$('#ch-metric button').forEach(function (b) { b.onclick = function () { metric = b.dataset.m; $$('#ch-metric button').forEach(function (x) { x.classList.toggle('on', x === b); }); drawChart(); }; });
    $('#timer-stop').onclick = timerStop;
    $('#timer-minus').onclick = function () { tEnd -= 15000; tick(); };
    $('#sum-ok').onclick = function () { $('#summary').classList.add('hidden'); };
    setInterval(function () { if ($('#view-training').classList.contains('active')) updateLive(); }, 1000);
    $$('#vl-mode button').forEach(function (b) { b.onclick = function () { vlMode = b.dataset.mode; renderVerlauf(); }; });
    $('#timer-plus').onclick = function () { tEnd += 15000; tTotal += 15; alerted = false; $('#timer').classList.remove('over'); tick(); };
    bindSettings(); bindData();
    window.addEventListener('scroll', function () { $('#top').classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });
    $('#topinfo').textContent = navigator.onLine ? '' : 'offline';
    window.addEventListener('online', function () { $('#topinfo').textContent = ''; });
    window.addEventListener('offline', function () { $('#topinfo').textContent = 'offline'; });
    show('training');
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { });
  }
  init();
  // Prüfzugang für Tests (Export/Import-Rundlauf); ändert nichts von selbst.
  window.Tagebuch = { csv: toCSV, importCSV: importCSV, importJSON: importJSON, state: function () { return state; },
    today: today, fmtKg: fmtKg, fmtDate: fmtDate, fmtShort: fmtShort, esc: esc, exById: exById, rmOf: rmOf, entriesFor: entriesFor,
    openExercise: function (id) { vlMode = 'ex'; renderVerlauf(); $('#ch-ex').value = id; drawChart(); window.scrollTo(0, 0); } };
})();
