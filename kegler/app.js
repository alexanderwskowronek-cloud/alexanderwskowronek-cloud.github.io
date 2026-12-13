/* Kegler – Kegelclub-Kasse. Vanilla JS, Daten nur lokal (localStorage). Beträge intern in Cent. */
(function () {
  'use strict';

  var KEY = 'kegler.v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var euro = function (c) { return (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var heute = function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var monatName = function (m) { var p = m.split('-'); return MONATE[+p[1] - 1] + ' ' + p[0]; };
  var datumLang = function (d) { var x = new Date(d + 'T12:00:00'); return x.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }); };

  /* ---------- Rechenkern (kern.js) ---------- */
  var K = window.KeglerKern;
  var ICON = {
    undo: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>'
  };
  var centAus = K.centAus, centText = K.centText, standard = K.standard;
  function normalisieren() { S = K.normalisieren(S); }
  function summe(f) { return K.summe(S, f); }
  function anzahl(mid, key, f) { return K.anzahl(S, mid, key, f); }
  function beitragFehlt(a) { return K.beitragFehlt(S, a); }
  function pudelRang(f) { return K.pudelRang(S, f); }
  function koenigRang() { return K.koenigRang(S); }
  function monateMitDaten() { return K.monateMitDaten(S); }
  function pudelKoenigMonat(m) { return K.pudelKoenigMonat(S, m); }
  function pudelTitel(mid) { return K.pudelTitel(S, mid, heute().slice(0, 7)); }
  function koenigVorschlag(mon) {
    var v = K.koenigVorschlag(S, mon);
    if (v) v.grund = v.regel === 'holz' ? 'meiste Holz im Schnitt (' + v.wert + ' Holz an ' + v.abende + (v.abende === 1 ? ' Abend)' : ' Abenden)')
      : 'wenigste Strafen je Abend (' + euro(v.wert) + ' im Schnitt, ' + v.abende + (v.abende === 1 ? ' Abend)' : ' Abende)');
    return v;
  }
  var mz = function (x, e, m) { return x + ' ' + (x === 1 ? e : m); };
  function csvText() { return K.csvText(S); }
  function importCSV(t) {
    var n = K.importCSV(S, t); speichern();
    return mz(n.neu, 'Buchung', 'Buchungen') + ' übernommen' + (n.doppelt ? ', ' + n.doppelt + ' schon vorhanden' : '') + (n.fehler ? ', ' + mz(n.fehler, 'Zeile', 'Zeilen') + ' fehlerhaft' : '');
  }
  function importJSON(t) { return K.importJSON(t); }
  function zusammenfuehren(d) {
    var n = K.zusammenfuehren(S, d); speichern();
    return 'Neu dazu: ' + mz(n.buchungen, 'Buchung', 'Buchungen') + ', ' + n.kegler + ' Kegler, ' + mz(n.abende, 'Abend', 'Abende') + (n.konflikte ? ' · ' + mz(n.konflikte, 'Kegelkönig', 'Kegelkönige') + ' abweichend, hier behalten' : '');
  }

  var S;
  function laden() {
    try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
    normalisieren();
  }
  var istZu = function (a) { return !!(a && a.zu); };
  // Abgeschlossene Abende nur nach Rückfrage ändern; die Rückfrage öffnet den Abend wieder.
  function wennOffen(a, fn) {
    if (!istZu(a)) { fn(); return; }
    bestaetigen('Der Kegelabend vom ' + datumLang(a.datum) + ' ist abgeschlossen. Trotzdem ändern? Er wird dafür wieder geöffnet und muss danach neu abgeschlossen werden.', function () {
      a.zu = null; speichern(); render(); setTimeout(fn, 60);
    }, 'Wieder öffnen');
  }
  var persistGefragt = false;
  function speichern() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Speichern fehlgeschlagen – Speicher voll?'); }
    // Browser bitten, die Daten nicht automatisch zu räumen (v. a. iOS)
    if (!persistGefragt && S.buchungen.length && navigator.storage && navigator.storage.persist) { persistGefragt = true; navigator.storage.persist().catch(function () {}); }
  }

  var ui = { tab: 'abend', aid: null, mid: null, person: null, statZeit: 'gesamt', statMonat: heute().slice(0, 7), kasseMonat: heute().slice(0, 7), undo: [], balken: null };

  var mitglied = function (id) { return S.members.find(function (m) { return m.id === id; }); };
  var mname = function (id) { var m = mitglied(id); return m ? m.name : '(gelöscht)'; };
  var aktive = function () { return S.members.filter(function (m) { return m.aktiv !== false; }); };
  var abend = function (id) { return S.abende.find(function (a) { return a.id === id; }); };
  var strafe = function (id) { return S.settings.strafen.find(function (s) { return s.id === id; }); };
  var sortAbende = function () { return S.abende.slice().sort(function (a, b) { return b.datum < a.datum ? -1 : b.datum > a.datum ? 1 : 0; }); };

  /* ---------- Berechnungen ---------- */

  /* ---------- Buchen ---------- */
  function buchen(o) {
    var b = Object.assign({ id: uid(), ts: Date.now() }, o);
    S.buchungen.push(b); speichern(); return b;
  }
  function entfernen(id) {
    var i = S.buchungen.findIndex(function (b) { return b.id === id; });
    if (i >= 0) { var b = S.buchungen.splice(i, 1)[0]; speichern(); return b; }
  }

  function haptik() { try { if (navigator.vibrate) navigator.vibrate(18); } catch (e) {} }

  /* ---------- Toast ---------- */
  var toastT;
  function toast(text, undoFn) {
    var t = $('#toast');
    t.innerHTML = '<span>' + esc(text) + '</span>' + (undoFn ? '<button type="button" id="toastundo">Rückgängig</button>' : '');
    t.hidden = false;
    if (undoFn) $('#toastundo').onclick = function () { undoFn(); t.hidden = true; };
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, undoFn ? 6000 : 2600);
  }

  /* ---------- Dialog ---------- */
  function dialog(html, onOk, opts) {
    opts = opts || {};
    var d = $('#dlg'), f = $('#dlgform');
    // OK steht im DOM zuerst (Enter = OK), wird per CSS rechts angezeigt.
    f.innerHTML = html + '<div class="dlgbtns">' + (onOk ? '<button class="btn pri" value="ok" type="submit">' + (opts.ok || 'Speichern') + '</button>' : '') +
      (opts.ohneAbbrechen ? '' : '<button class="btn" value="cancel" type="submit" formnovalidate>' + (opts.abbrechen || 'Abbrechen') + '</button>') + '</div>';
    f.onsubmit = function (e) {
      var v = e.submitter ? e.submitter.value : 'ok';
      if (v === 'ok' && onOk) { e.preventDefault(); if (onOk(f) !== false) d.close(); }
    };
    if (opts.init) opts.init(f);
    d.showModal();
    var first = f.querySelector('input:not([type=hidden]),select');
    if (first && !opts.keinFokus) setTimeout(function () { first.focus(); }, 30);
  }
  function bestaetigen(text, ok, okText) {
    dialog('<h2>Sicher?</h2><p>' + esc(text) + '</p>', function () { ok(); }, { ok: okText || 'Ja', keinFokus: true });
  }

  /* ---------- Theme ---------- */
  function theme() {
    var t = S.settings.theme;
    if (t === 'hell' || t === 'dunkel') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
  }

  /* ---------- Rendern ---------- */
  function render() {
    theme();
    $('#clubname').textContent = S.settings.club || 'Kegler';
    var g = summe();
    $('#topinfo').innerHTML = 'Offen <b class="num">' + euro(g.offen) + '</b>';
    var db = $('#demoband');
    db.hidden = !S.demo;
    if (S.demo) db.innerHTML = '<span>Beispielclub</span><button type="button" class="btn small" data-act="demo-weg">Beispieldaten löschen</button>';
    var pv = $('#view-person');
    if (ui.person && !mitglied(ui.person)) ui.person = null;
    document.querySelectorAll('.view').forEach(function (v) { v.classList.toggle('active', ui.person ? v === pv : v.id === 'view-' + ui.tab); });
    if (ui.person) rPerson(); else ({ abend: rAbend, kasse: rKasse, stat: rStat, mehr: rMehr })[ui.tab]();
    wachHalten();
  }

  /* ---------- Teilen ---------- */
  // Teilen-Menü des Handys; ohne Teilen-Menü (oder bei Fehler) in die Zwischenablage.
  function teilen(text, titel) {
    if (navigator.share) {
      navigator.share({ title: titel || S.settings.club, text: text }).catch(function (e) { if (!e || e.name !== 'AbortError') kopieren(text); });
      return;
    }
    kopieren(text);
  }
  function textDialog(titel, text, shareTitel) {
    dialog('<h2>' + esc(titel) + '</h2><pre class="bericht">' + esc(text) + '</pre>', function () { teilen(text, shareTitel || titel); },
      { ok: navigator.share ? 'Teilen' : 'Kopieren', abbrechen: 'Schließen', keinFokus: true });
  }

  /* ---------- Bildschirm anlassen während eines offenen Abends ---------- */
  var wachSperre = null;
  function wachHalten() {
    var a = S.abende.length ? aktuellerAbend() : null;
    var soll = S.settings.wach && !ui.person && ui.tab === 'abend' && a && !istZu(a) && document.visibilityState === 'visible';
    if (soll && !wachSperre && navigator.wakeLock) {
      wachSperre = 'warte';
      navigator.wakeLock.request('screen').then(function (s) { wachSperre = s; s.addEventListener('release', function () { wachSperre = null; }); }, function () { wachSperre = null; });
    } else if (!soll && wachSperre && wachSperre !== 'warte') { wachSperre.release().catch(function () {}); wachSperre = null; }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') wachHalten(); });

  /* ===== Abend ===== */
  function aktuellerAbend() {
    var a = ui.aid && abend(ui.aid);
    if (!a) { var l = sortAbende(); a = l[0]; ui.aid = a ? a.id : null; }
    return a;
  }
  function rAbend() {
    var v = $('#view-abend');
    if (!S.members.length) {
      v.innerHTML = '<div class="card start"><img class="startlogo" src="icons/icon-192.png" alt="" width="72" height="72"><b>Willkommen beim Kegler</b><p>Die Kasse für euren Kegelclub: Strafen per Knopfdruck, Beiträge, Spiele mit Betrag, Kegelkönig. Alles bleibt auf diesem Handy.</p>' +
        '<button class="btn pri block" data-act="kegler-neu">Eigenen Club anlegen</button>' +
        '<button class="btn block" data-act="demo">Beispielclub ausprobieren</button>' +
        '<p class="hint">Der Beispielclub hat 6 Kegler und 3 Kegelabende. Mit „Beispieldaten löschen“ fängst du danach leer an.</p>' +
        '<button class="linkbtn" data-act="import">Backup eines anderen Kassenwarts einlesen</button></div>';
      return;
    }
    var a = aktuellerAbend();
    if (!a) {
      v.innerHTML = '<div class="card leer"><b>Kein Kegelabend angelegt</b>Starte den heutigen Abend, dann kannst du Strafen tippen.<br><br>' +
        '<button class="btn pri" data-act="abend-neu">Kegelabend starten</button></div>';
      return;
    }
    var zu = istZu(a);
    var da = a.anwesend.filter(function (id) { return mitglied(id); });
    if (!ui.mid || da.indexOf(ui.mid) < 0) ui.mid = da[0] || null;
    var inA = function (b) { return b.aid === a.id; };
    var h = '<div class="abendkopf"><div class="titel"><b>Kegelabend</b><span class="sub">' + esc(datumLang(a.datum)) + ' · <span class="' + (zu ? '' : 'ok') + '">' + (zu ? 'abgeschlossen' : 'läuft') + '</span> · ' + da.length + ' von ' + aktive().length + ' da</span></div>' +
      '<button class="btn small" data-act="abend-wahl">Abende</button><button class="btn small" data-act="abend-bearb" aria-label="Abend bearbeiten, Anwesenheit">Ändern</button></div>';

    if (zu) {
      var t = new Date(a.zu);
      h += '<div class="card zubanner"><div class="grow"><b>Abgeschlossen</b><small>' + esc(datumLang(heuteVon(t))) + ', ' + pad(t.getHours()) + ':' + pad(t.getMinutes()) + ' Uhr. Änderungen nur nach Rückfrage.</small></div>' +
        '<button class="btn small pri" data-act="abend-neu">+ Neuer Abend</button></div>';
    }

    h += '<div class="keglerbar" role="radiogroup" aria-label="Kegler wählen">';
    da.forEach(function (id) {
      var s = summe(function (b) { return inA(b) && b.mid === id; });
      h += '<button class="kegler' + (id === ui.mid ? ' on' : '') + '" role="radio" aria-label="' + esc(mname(id)) + ', heute ' + euro(s.soll) + '" aria-checked="' + (id === ui.mid) + '" data-act="kegler-wahl" data-id="' + id + '"><b>' + esc(mname(id)) + '</b><span class="num">' + euro(s.soll) + '</span></button>';
    });
    h += '<button class="kegler plus" data-act="abend-bearb" aria-label="Anwesenheit ändern"><b>Anwesend</b><span>' + (aktive().length - da.length) + ' fehlen</span></button>';
    h += '</div>';

    if (ui.mid) {
      h += '<div class="strafen' + (zu ? ' zu' : '') + '" aria-label="Strafen für ' + esc(mname(ui.mid)) + '">';
      S.settings.strafen.forEach(function (s) {
        var n = anzahl(ui.mid, s.id, inA);
        h += '<button class="push' + (s.gross ? ' verloren' : '') + '" data-act="strafe" data-id="' + s.id + '" aria-label="' + esc(s.name) + ' für ' + esc(mname(ui.mid)) + ', bisher ' + n + '">' +
          '<span class="pn">' + esc(s.name) + '</span><span class="pb num">' + euro(s.cent) + '</span><span class="pc num' + (n ? '' : ' null') + '">' + n + '</span></button>';
      });
      h += '</div>';
      var letzte = S.buchungen.filter(function (x) { return x.aid === a.id && (x.art === 'strafe' || x.art === 'spiel'); }).sort(function (x, y) { return y.ts - x.ts; })[0];
      if (!zu) h += '<div class="undobar"><button class="btn undo" data-act="undo"' + (letzte && !zu ? '' : ' disabled') + ' aria-label="Rückgängig' + (letzte ? ': ' + esc(letzte.text) + ', ' + esc(mname(letzte.mid)) : '') + '">' + ICON.undo + '<span><b>Rückgängig</b><small>' + (letzte ? esc(letzte.text) + ' · ' + esc(mname(letzte.mid)) : 'noch nichts gebucht') + '</small></span></button>' +
        '<button class="btn" data-act="spiel">Spiel mit Betrag</button></div>';
    } else {
      h += '<div class="card leer">Niemand anwesend. <button class="linkbtn" data-act="abend-bearb">Anwesende wählen</button></div>';
    }

    // Abendübersicht
    var arten = S.settings.strafen;
    h += '<div class="card"><h2>Abrechnung des Abends <button class="btn small" data-act="bericht">Teilen</button></h2><div class="tablewrap"><table><thead><tr><th>Kegler</th><th class="r">Strafen</th><th class="r">' + (S.settings.periode === 'abend' ? 'Spiele + Beitr.' : 'Spiele') + '</th><th class="r">Summe</th></tr></thead><tbody>';
    var tot = 0, totS = 0, totG = 0;
    da.forEach(function (id) {
      var st = 0, sp = 0, n = 0;
      S.buchungen.forEach(function (b) { if (inA(b) && b.mid === id) { if (b.art === 'strafe') { st += b.cent; n++; } else if (b.art === 'spiel' || b.art === 'beitrag') sp += b.cent; } });
      tot += st + sp; totS += st; totG += sp;
      var hz = a.holz[id];
      h += '<tr class="tap" data-act="kegler-detail" data-id="' + id + '"><td>' + esc(mname(id)) + ' <span class="muted">›</span>' + (hz ? '<br><small class="muted">' + hz + ' Holz</small>' : '') + '</td><td class="r num">' + (n ? n + '× · ' : '') + euro(st) + '</td><td class="r num">' + euro(sp) + '</td><td class="r num"><b>' + euro(st + sp) + '</b></td></tr>';
    });
    h += '<tr class="sum"><td>Gesamt</td><td class="r num">' + euro(totS) + '</td><td class="r num">' + euro(totG) + '</td><td class="r num">' + euro(tot) + '</td></tr></tbody></table></div>';
    var striche = arten.map(function (s) { return { s: s, n: anzahl(null, s.id, inA) }; }).filter(function (x) { return x.n; });
    if (striche.length) h += '<p class="hint">' + striche.map(function (x) { return esc(x.s.name) + ' ' + x.n + '×'; }).join(' · ') + '</p>';
    h += '<button class="btn block" style="margin-top:10px" data-act="holz">Ergebnisse (Holz) ' + (Object.keys(a.holz).length ? 'ändern' : 'eintragen') + '</button>';
    if (S.settings.periode === 'abend') {
      var fehlt = beitragFehlt(a);
      h += '<p class="hint">Beitrag ' + euro(S.settings.beitrag) + ' je Anwesendem: ' + (fehlt.length ? (zu ? fehlt.length + ' noch nicht gebucht.' : 'wird beim Abschließen für ' + fehlt.length + ' gebucht.') : 'für alle Anwesenden gebucht ✓') + '</p>';
      if (fehlt.length && zu) h += '<button class="btn block" data-act="beitrag-abend">Beitrag für ' + fehlt.length + ' nachbuchen</button>';
    }
    h += '</div>';
    if (!zu) h += '<button class="btn pri block gross" data-act="abschliessen">Abend abschließen</button>';
    v.innerHTML = h;
  }
  function heuteVon(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function beitragBuchen(a, ids) {
    ids.forEach(function (id) { buchen({ art: 'beitrag', mid: id, aid: a.id, datum: a.datum, key: 'abend-' + a.id, text: 'Beitrag Abend', cent: S.settings.beitrag }); });
  }
  function abschliessen() {
    var a = aktuellerAbend(); if (!a || istZu(a)) return;
    var s = summe(function (b) { return b.aid === a.id && b.art !== 'beitrag'; });
    var fehlt = S.settings.periode === 'abend' ? beitragFehlt(a) : [];
    var h = '<h2>Abend abschließen?</h2><p>' + esc(datumLang(a.datum)) + ' · ' + a.anwesend.filter(mitglied).length + ' Kegler anwesend</p>' +
      '<p>Strafen und Spiele: <b class="num">' + euro(s.soll) + '</b></p>' +
      (fehlt.length ? '<p>Beitrag ' + euro(S.settings.beitrag) + ' wird für ' + fehlt.length + ' Anwesende gebucht: <b class="num">' + euro(S.settings.beitrag * fehlt.length) + '</b></p>' : '') +
      (Object.keys(a.holz).length ? '' : '<p class="hint">Tipp: Ergebnisse (Holz) eintragen, dann schlägt die App den Kegelkönig daraus vor.</p>') +
      '<p class="hint">Danach ist der Abend gesperrt. Ändern geht nur nach Rückfrage.</p>';
    dialog(h, function () {
      if (fehlt.length) beitragBuchen(a, fehlt);
      a.zu = Date.now(); speichern(); render();
      setTimeout(function () { textDialog('Abend abgeschlossen – Bericht teilen?', berichtText(), S.settings.club + ' – Kegelabend'); }, 80);
    }, { ok: 'Abschließen', keinFokus: true });
  }
  function holzDialog() {
    var a = aktuellerAbend(); if (!a) return;
    wennOffen(a, function () {
      var ids = a.anwesend.filter(mitglied);
      dialog('<h2>Ergebnisse (Holz)</h2><p class="sub">Geworfene Holz je Kegler an diesem Abend. Leer lassen, wenn nicht gewertet.</p>' +
        ids.map(function (id) { return '<label class="field rowfield">' + esc(mname(id)) + ' <input type="number" inputmode="numeric" min="0" max="9999" name="h_' + id + '" value="' + (a.holz[id] || '') + '"></label>'; }).join(''),
        function (f) {
          ids.forEach(function (id) { var x = parseInt(f['h_' + id].value, 10); if (x >= 0) a.holz[id] = x; else delete a.holz[id]; });
          speichern(); render(); toast('Ergebnisse gespeichert');
        });
    });
  }

  function strafeTippen(sid, btn) {
    var a = aktuellerAbend(), s = strafe(sid);
    if (!a || !ui.mid || !s) return;
    if (istZu(a)) { wennOffen(a, function () { strafeTippen(sid, btn); }); return; }
    var b = buchen({ art: 'strafe', mid: ui.mid, aid: a.id, datum: a.datum, key: s.id, text: s.name, cent: s.cent });
    ui.undo.push(b.id);
    haptik();
    render();
    var nb = $('.push[data-id="' + sid + '"]'); if (nb) { nb.classList.remove('flash'); void nb.offsetWidth; nb.classList.add('flash'); }
    toast(s.name + ' · ' + mname(b.mid) + ' · ' + euro(s.cent));
  }
  function undoId(id) {
    var b = entfernen(id);
    ui.undo = ui.undo.filter(function (x) { return x !== id; });
    render();
    if (b) toast('Zurückgenommen: ' + b.text + ' · ' + mname(b.mid));
  }
  function undoLetzte() {
    var a = aktuellerAbend();
    if (istZu(a)) return;
    for (var i = ui.undo.length - 1; i >= 0; i--) {
      var b = S.buchungen.find(function (x) { return x.id === ui.undo[i]; });
      if (b && a && b.aid === a.id) { undoId(b.id); return; }
    }
    // Nach Neustart: jüngste Strafe/Geldspiel dieses Abends zurücknehmen
    var l = S.buchungen.filter(function (x) { return a && x.aid === a.id && (x.art === 'strafe' || x.art === 'spiel'); }).sort(function (x, y) { return y.ts - x.ts; });
    if (l[0]) undoId(l[0].id);
  }

  function abendDialog(a) {
    var neu = !a;
    var anw = a ? a.anwesend.slice() : aktive().map(function (m) { return m.id; });
    var chips = function () { return aktive().concat(a ? a.anwesend.map(mitglied).filter(function (m) { return m && m.aktiv === false; }) : []).map(function (m) { return '<button type="button" class="chip' + (anw.indexOf(m.id) >= 0 ? ' on' : '') + '" data-mid="' + m.id + '">' + esc(m.name) + '</button>'; }).join(''); };
    dialog('<h2>' + (neu ? 'Kegelabend starten' : 'Kegelabend bearbeiten') + '</h2>' +
      '<label class="field">Datum <input type="date" name="datum" required value="' + (a ? a.datum : heute()) + '"></label>' +
      '<div class="field">Anwesend <span class="muted" style="font-weight:400">(antippen zum An- und Abwählen)</span></div><div class="chips" id="anwchips">' + chips() + '</div>' +
      (neu && S.abende.some(function (x) { return !istZu(x); }) ? '<p class="hint">Hinweis: Der Abend vom ' + esc(datumLang(S.abende.filter(function (x) { return !istZu(x); })[0].datum)) + ' ist noch nicht abgeschlossen.</p>' : '') +
      (neu ? '' : '<button type="button" class="btn warn small" id="abendloeschen">Abend löschen</button>'),
      function (f) {
        var d = f.datum.value;
        if (!d) return false;
        var pos = function (id) { var i = S.members.findIndex(function (m) { return m.id === id; }); return i < 0 ? 999 : i; };
        anw.sort(function (x, y) { return pos(x) - pos(y); });
        if (neu) { a = { id: uid(), datum: d, anwesend: anw, holz: {}, zu: null }; S.abende.push(a); ui.aid = a.id; }
        else {
          var raus = a.anwesend.filter(function (id) { return anw.indexOf(id) < 0; });
          var mitBuchung = raus.filter(function (id) { return S.buchungen.some(function (b) { return b.aid === a.id && b.mid === id && b.art !== 'beitrag'; }); });
          if (mitBuchung.length) { toast(mitBuchung.map(mname).join(', ') + ' hat an diesem Abend schon Buchungen – erst die Buchungen löschen'); return false; }
          // Beitrag pro Abend gilt nur für Anwesende
          var weg = S.buchungen.filter(function (b) { return b.aid === a.id && b.art === 'beitrag' && raus.indexOf(b.mid) >= 0; }).length;
          if (weg) S.buchungen = S.buchungen.filter(function (b) { return !(b.aid === a.id && b.art === 'beitrag' && raus.indexOf(b.mid) >= 0); });
          raus.forEach(function (id) { delete a.holz[id]; });
          a.datum = d; a.anwesend = anw;
          S.buchungen.forEach(function (b) { if (b.aid === a.id) b.datum = d; });
          if (weg) setTimeout(function () { toast(weg + (weg === 1 ? ' Abendbeitrag' : ' Abendbeiträge') + ' entfernt (nicht anwesend)'); }, 50);
        }
        speichern(); render();
      }, {
        ok: neu ? 'Starten' : 'Speichern', keinFokus: true, init: function (f) {
          f.querySelector('#anwchips').onclick = function (e) {
            var c = e.target.closest('.chip'); if (!c) return;
            var id = c.dataset.mid, i = anw.indexOf(id);
            if (i >= 0) anw.splice(i, 1); else anw.push(id);
            c.classList.toggle('on');
          };
          var del = f.querySelector('#abendloeschen');
          if (del) del.onclick = function () {
            var n = S.buchungen.filter(function (b) { return b.aid === a.id; }).length;
            $('#dlg').close();
            bestaetigen('Den Abend vom ' + datumLang(a.datum) + ' mit ' + n + ' Buchungen löschen? Das lässt sich nicht rückgängig machen (vorher Backup ziehen).', function () {
              S.buchungen = S.buchungen.filter(function (b) { return b.aid !== a.id; });
              S.abende = S.abende.filter(function (x) { return x.id !== a.id; });
              ui.aid = null; speichern(); render();
            }, 'Löschen');
          };
        }
      });
  }

  function abendWahl() {
    var l = sortAbende();
    var h = '<h2>Kegelabende</h2><button type="button" class="btn pri block" id="neuabend">+ Neuen Abend starten</button><ul class="list" style="margin-top:8px">';
    l.forEach(function (a) {
      var s = summe(function (b) { return b.aid === a.id; });
      h += '<li><button type="button" class="linkbtn grow" style="text-align:left" data-aid="' + a.id + '">' + esc(datumLang(a.datum)) + (a.id === ui.aid ? ' ✓' : '') + '<small class="muted">' + a.anwesend.length + ' Kegler · ' + (istZu(a) ? 'abgeschlossen' : 'läuft') + '</small></button><span class="num">' + euro(s.soll) + '</span></li>';
    });
    h += '</ul>';
    dialog(h, null, {
      abbrechen: 'Schließen', keinFokus: true, init: function (f) {
        f.querySelector('#neuabend').onclick = function () { $('#dlg').close(); abendDialog(null); };
        f.querySelectorAll('[data-aid]').forEach(function (b) { b.onclick = function () { ui.aid = b.dataset.aid; $('#dlg').close(); render(); }; });
      }
    });
  }

  function spielDialog() {
    var a = aktuellerAbend(); if (!a) return;
    if (istZu(a)) { wennOffen(a, spielDialog); return; }
    var sel = ui.mid ? [ui.mid] : [];
    var spiel = S.settings.spiele[0] ? S.settings.spiele[0].name : '';
    var html = '<h2>Spiel mit Betrag</h2>' +
      '<div class="field">Spiel</div><div class="chips" id="spielchips">' + S.settings.spiele.map(function (s) { return '<button type="button" class="chip' + (s.name === spiel ? ' on' : '') + '" data-s="' + esc(s.name) + '">' + esc(s.name) + '</button>'; }).join('') +
      '<button type="button" class="chip" data-s="__neu">+ Neues Spiel</button></div>' +
      '<label class="field" id="neuspielwrap" hidden>Name des Spiels <input type="text" name="neuspiel" maxlength="40" placeholder="z. B. Hausnummer"></label>' +
      '<label class="field">Betrag je Kegler (€) <input type="text" inputmode="decimal" name="betrag" required placeholder="z. B. 1,50" autocomplete="off"></label>' +
      '<div class="betrag">' + [50, 100, 150, 200, 500].map(function (c) { return '<button type="button" class="btn small" data-c="' + c + '">' + centText(c).replace(',00', '') + ' €</button>'; }).join('') + '</div>' +
      '<div class="field">Wer zahlt? <span class="muted" style="font-weight:400">(mehrere möglich)</span></div><div class="chips" id="zahlerchips">' +
      a.anwesend.filter(mitglied).map(function (id) { return '<button type="button" class="chip' + (sel.indexOf(id) >= 0 ? ' on' : '') + '" data-mid="' + id + '">' + esc(mname(id)) + '</button>'; }).join('') +
      '</div><button type="button" class="linkbtn" id="alle">Alle wählen</button><p class="hint" id="spielsum"></p>';
    dialog(html, function (f) {
      var c = centAus(f.betrag.value);
      var name = spiel === '__neu' ? f.neuspiel.value.trim() : spiel;
      if (!name) { toast('Bitte ein Spiel wählen oder benennen'); return false; }
      if (!(c > 0)) { toast('Bitte einen gültigen Betrag eingeben'); f.betrag.focus(); return false; }
      if (!sel.length) { toast('Bitte mindestens einen Kegler wählen'); return false; }
      if (spiel === '__neu' && !S.settings.spiele.some(function (x) { return x.name === name; })) S.settings.spiele.push({ id: 'sp-' + uid(), name: name });
      var ids = [];
      sel.forEach(function (mid) { var b = buchen({ art: 'spiel', mid: mid, aid: a.id, datum: a.datum, key: name, text: name, cent: c }); ids.push(b.id); ui.undo.push(b.id); });
      render();
      toast(name + ' · ' + sel.length + ' × ' + euro(c), function () { ids.forEach(function (id) { entfernen(id); }); ui.undo = ui.undo.filter(function (x) { return ids.indexOf(x) < 0; }); render(); });
    }, {
      ok: 'Buchen', keinFokus: true, init: function (f) {
        var upd = function () {
          var c = centAus(f.betrag.value);
          f.querySelector('#spielsum').textContent = c > 0 && sel.length ? sel.length + ' × ' + euro(c) + ' = ' + euro(c * sel.length) : '';
        };
        f.querySelector('#spielchips').onclick = function (e) {
          var c = e.target.closest('.chip'); if (!c) return;
          spiel = c.dataset.s;
          f.querySelectorAll('#spielchips .chip').forEach(function (x) { x.classList.toggle('on', x === c); });
          f.querySelector('#neuspielwrap').hidden = spiel !== '__neu';
          if (spiel === '__neu') f.neuspiel.focus();
        };
        f.querySelector('#zahlerchips').onclick = function (e) {
          var c = e.target.closest('.chip'); if (!c) return;
          var i = sel.indexOf(c.dataset.mid); if (i >= 0) sel.splice(i, 1); else sel.push(c.dataset.mid);
          c.classList.toggle('on'); upd();
        };
        f.querySelector('#alle').onclick = function () {
          sel = a.anwesend.filter(mitglied).slice();
          f.querySelectorAll('#zahlerchips .chip').forEach(function (x) { x.classList.add('on'); }); upd();
        };
        f.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { f.betrag.value = centText(+b.dataset.c); upd(); }; });
        f.betrag.oninput = upd;
      }
    });
  }

  function keglerDetail(mid, nurAbend) {
    var a = nurAbend ? aktuellerAbend() : null;
    var l = S.buchungen.filter(function (b) { return b.mid === mid && (!a || b.aid === a.id); }).sort(function (x, y) { return y.ts - x.ts; });
    var h = '<h2>' + esc(mname(mid)) + (a ? ' · ' + esc(datumLang(a.datum)) : '') + '</h2>';
    if (!l.length) h += '<p class="muted">Keine Buchungen.</p>';
    h += '<ul class="list">';
    l.forEach(function (b) {
      var t = new Date(b.ts);
      h += '<li><span class="grow">' + esc(b.text) + '<small>' + esc(artText(b.art)) + ' · ' + (a ? pad(t.getHours()) + ':' + pad(t.getMinutes()) + ' Uhr' : datumLang(b.datum)) + '</small></span>' +
        '<span class="num' + (b.art === 'zahlung' ? ' ok' : '') + '">' + (b.art === 'zahlung' ? '−' : '') + euro(b.cent) + '</span>' +
        '<button type="button" class="btn small warn" data-del="' + b.id + '" aria-label="Buchung löschen">✕</button></li>';
    });
    h += '</ul>';
    dialog(h, null, {
      abbrechen: 'Schließen', keinFokus: true, init: function (f) {
        f.querySelectorAll('[data-del]').forEach(function (btn) {
          btn.onclick = function () {
            var x = S.buchungen.find(function (y) { return y.id === btn.dataset.del; });
            var xa = x && x.aid ? abend(x.aid) : null;
            var weg = function () {
              var b = entfernen(btn.dataset.del);
              btn.closest('li') && btn.closest('li').remove(); render();
              if (b) toast('Gelöscht: ' + b.text, function () { S.buchungen.push(b); speichern(); render(); });
            };
            if (istZu(xa)) { $('#dlg').close(); wennOffen(xa, weg); } else weg();
          };
        });
      }
    });
  }
  function artText(a) { return K.ART_TEXT[a] || a; }

  function berichtText() {
    var a = aktuellerAbend(); if (!a) return '';
    var inA = function (b) { return b.aid === a.id; };
    var z = [S.settings.club + ' – Kegelabend ' + datumLang(a.datum), ''];
    var tot = 0;
    a.anwesend.filter(mitglied).forEach(function (id) {
      var teile = {}, sum = 0;
      S.buchungen.forEach(function (b) { if (inA(b) && b.mid === id) { teile[b.text] = (teile[b.text] || 0) + 1; sum += b.cent; } });
      tot += sum;
      var t = Object.keys(teile).map(function (k) { return teile[k] + '× ' + k; }).join(', ');
      z.push(mname(id) + ': ' + euro(sum) + (t ? ' (' + t + ')' : ''));
    });
    z.push('', 'Gesamt: ' + euro(tot));
    var pk = pudelRang(inA)[0];
    if (pk && pk.n) z.push('Pudelkönig des Abends: ' + mname(pk.id) + ' (' + pk.n + ' Pudel)');
    var hz = Object.keys(a.holz).filter(mitglied).sort(function (x, y) { return a.holz[y] - a.holz[x]; });
    if (hz.length) z.push('Bestes Ergebnis: ' + mname(hz[0]) + ' (' + a.holz[hz[0]] + ' Holz)');
    var mon = a.datum.slice(0, 7);
    if (S.koenige[mon]) z.push('Kegelkönig ' + monatName(mon) + ': ' + mname(S.koenige[mon]));
    return z.join('\n');
  }
  function bericht() { textDialog('Abendbericht', berichtText(), S.settings.club + ' – Kegelabend'); }
  function kopieren(t) {
    var alt = function () {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      ($('#dlg').open ? $('#dlg') : document.body).appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove(); toast(ok ? 'In die Zwischenablage kopiert' : 'Kopieren nicht möglich – Text bitte markieren');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('In die Zwischenablage kopiert'); }, alt);
    else alt();
  }

  /* ===== Teilen-Texte ===== */
  function stand() { var d = new Date(); return d.toLocaleDateString('de-DE') + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' Uhr'; }
  function kassenstandText() {
    var g = summe();
    var z = [S.settings.club + ' – Kassenstand vom ' + stand(), '', 'In der Kasse: ' + euro(g.bezahlt), 'Noch offen: ' + euro(g.offen), '', 'Offen je Kegler:'];
    S.members.forEach(function (m) {
      var s = summe(function (b) { return b.mid === m.id; });
      if (!s.soll && !s.bezahlt) return;
      z.push(m.name + ': ' + (s.offen > 0 ? euro(s.offen) : s.offen < 0 ? euro(-s.offen) + ' Guthaben' : 'alles bezahlt ✓'));
    });
    return z.join('\n');
  }
  function kontoText(mid) {
    var s = summe(function (b) { return b.mid === mid; });
    var t = { strafe: [0, 0], spiel: [0, 0], beitrag: [0, 0], zahlung: [0, 0] };
    S.buchungen.forEach(function (b) { if (b.mid === mid && t[b.art]) { t[b.art][0]++; t[b.art][1] += b.cent; } });
    var z = [S.settings.club + ' – Kontoauszug ' + mname(mid), 'Stand ' + stand(), '',
      'Beiträge: ' + euro(t.beitrag[1]) + ' (' + t.beitrag[0] + ')',
      'Strafen: ' + euro(t.strafe[1]) + ' (' + t.strafe[0] + ')',
      'Spiele mit Betrag: ' + euro(t.spiel[1]) + ' (' + t.spiel[0] + ')',
      'Fällig gesamt: ' + euro(s.soll),
      'Bezahlt: ' + euro(s.bezahlt) + ' (' + t.zahlung[0] + (t.zahlung[0] === 1 ? ' Zahlung)' : ' Zahlungen)'), '',
      s.offen > 0 ? 'Offen: ' + euro(s.offen) : s.offen < 0 ? 'Guthaben: ' + euro(-s.offen) : 'Alles bezahlt ✓'];
    return z.join('\n');
  }

  /* ===== Persönliche Seite ===== */
  function rPerson() {
    var v = $('#view-person'), mid = ui.person, m = mitglied(mid);
    var s = summe(function (b) { return b.mid === mid; });
    var h = '<div class="abendkopf"><button class="btn small" data-act="person-zurueck" aria-label="Zurück">‹ Zurück</button><div class="titel"><b>' + esc(m.name) + '</b>' + (m.aktiv === false ? '<span class="sub">inaktiv</span>' : '') + '</div></div>';
    h += '<div class="kpis"><div class="kpi"><small>' + (s.offen < 0 ? 'Guthaben' : 'Offen') + '</small><b class="num ' + (s.offen > 0 ? 'offen' : 'ok') + '">' + euro(Math.abs(s.offen)) + '</b></div>' +
      '<div class="kpi"><small>Fällig</small><b class="num">' + euro(s.soll) + '</b></div><div class="kpi"><small>Bezahlt</small><b class="num">' + euro(s.bezahlt) + '</b></div></div>';
    h += '<div class="aktionen"><button class="btn pri" data-act="zahlung" data-id="' + mid + '">+ Zahlung</button><button class="btn" data-act="kontoauszug" data-id="' + mid + '">Kontoauszug teilen</button></div>';

    // Titel
    var kt = Object.keys(S.koenige).filter(function (x) { return S.koenige[x] === mid; }).sort();
    var pt = pudelTitel(mid);
    h += '<div class="card"><h2>Titel</h2><div class="titelreihe"><div class="titelbox"><b>' + kt.length + '</b><small>Kegelkönig</small></div><div class="titelbox"><b>' + pt.length + '</b><small>Pudelkönig</small></div></div>' +
      (kt.length ? '<p class="hint">Kegelkönig: ' + kt.map(monatName).join(', ') + '</p>' : '') + (pt.length ? '<p class="hint">Pudelkönig: ' + pt.map(monatName).join(', ') + '</p>' : '') + '</div>';

    // Anwesenheit und Holz
    var gesamt = S.abende.length, da = S.abende.filter(function (a) { return a.anwesend.indexOf(mid) >= 0; });
    var holz = da.map(function (a) { return a.holz[mid]; }).filter(function (x) { return x > 0; });
    var st = S.buchungen.filter(function (b) { return b.mid === mid && b.art === 'strafe'; });
    var stc = st.reduce(function (x, b) { return x + b.cent; }, 0);
    h += '<div class="card"><h2>Kegelabende</h2><ul class="list">' +
      '<li><span class="grow">Anwesend</span><b class="num">' + da.length + ' von ' + gesamt + (gesamt ? ' (' + Math.round(da.length / gesamt * 100) + ' %)' : '') + '</b></li>' +
      '<li><span class="grow">Strafen je Abend im Schnitt</span><b class="num">' + (da.length ? euro(Math.round(stc / da.length)) : '–') + '</b></li>' +
      '<li><span class="grow">Holz im Schnitt</span><b class="num">' + (holz.length ? Math.round(holz.reduce(function (x, y) { return x + y; }, 0) / holz.length) : '–') + '</b></li>' +
      '<li><span class="grow">Bestes Ergebnis</span><b class="num">' + (holz.length ? Math.max.apply(null, holz) + ' Holz' : '–') + '</b></li></ul></div>';

    // Strafen nach Art
    h += '<div class="card"><h2>Strafen nach Art</h2>' + artBalken(function (b) { return b.mid === mid; }, true) + '</div>';

    // Buchungen
    var l = S.buchungen.filter(function (b) { return b.mid === mid; }).sort(function (x, y) { return (y.datum + y.ts) > (x.datum + x.ts) ? 1 : -1; });
    h += '<div class="card"><h2>Buchungen</h2>';
    if (!l.length) h += '<p class="muted">Keine Buchungen.</p>';
    h += '<ul class="list">';
    l.slice(0, 80).forEach(function (b) {
      h += '<li><span class="grow">' + esc(b.text) + '<small>' + esc(artText(b.art)) + ' · ' + esc(datumLang(b.datum)) + '</small></span>' +
        '<span class="num' + (b.art === 'zahlung' ? ' ok' : '') + '">' + (b.art === 'zahlung' ? '−' : '') + euro(b.cent) + '</span>' +
        '<button type="button" class="btn small warn" data-act="buchung-weg" data-id="' + b.id + '" aria-label="Buchung löschen">✕</button></li>';
    });
    h += '</ul>' + (l.length > 80 ? '<p class="hint">' + (l.length - 80) + ' ältere Buchungen im CSV-Export.</p>' : '') + '</div>';
    v.innerHTML = h;
  }
  function buchungWeg(id) {
    var x = S.buchungen.find(function (y) { return y.id === id; }); if (!x) return;
    var xa = x.aid ? abend(x.aid) : null;
    var weg = function () { var b = entfernen(id); render(); if (b) toast('Gelöscht: ' + b.text, function () { S.buchungen.push(b); speichern(); render(); }); };
    if (istZu(xa)) wennOffen(xa, weg); else weg();
  }

  /* ===== Kasse ===== */
  function rKasse() {
    var v = $('#view-kasse');
    var g = summe();
    var h = '<div class="kpis"><div class="kpi"><small>In der Kasse</small><b class="num ok">' + euro(g.bezahlt) + '</b></div>' +
      '<div class="kpi"><small>Offen</small><b class="num offen">' + euro(g.offen) + '</b></div>' +
      '<div class="kpi"><small>Gesamt fällig</small><b class="num">' + euro(g.soll) + '</b></div></div>';

    // Beiträge
    var mon = ui.kasseMonat;
    h += '<div class="card"><h2>Beitrag</h2><p class="sub">' + euro(S.settings.beitrag) + ' je Kegler ' + (S.settings.periode === 'monat' ? 'und Monat' : 'und Abend (wird im Abend gebucht)') + ' · einstellbar unter Mehr</p>';
    if (S.settings.periode === 'monat') {
      var schon = S.buchungen.filter(function (b) { return b.art === 'beitrag' && b.key === mon; }).map(function (b) { return b.mid; });
      var fehlt = aktive().filter(function (m) { return schon.indexOf(m.id) < 0; });
      h += '<div class="row" style="margin-top:10px"><input type="month" id="kmonat" value="' + mon + '" style="flex:1"><button class="btn pri" data-act="beitrag-monat"' + (fehlt.length ? '' : ' disabled') + '>' +
        (fehlt.length ? 'Für ' + fehlt.length + ' buchen' : 'Gebucht ✓') + '</button></div>';
    }
    h += '</div>';

    // Je Kegler
    h += '<div class="card"><h2>Konten der Kegler <button class="btn small" data-act="kassenstand">Teilen</button></h2><div class="tablewrap"><table class="eng"><thead><tr><th>Kegler</th><th class="r">Fällig</th><th class="r">Bezahlt</th><th class="r">Offen</th><th></th></tr></thead><tbody>';
    S.members.forEach(function (m) {
      var s = summe(function (b) { return b.mid === m.id; });
      if (m.aktiv === false && !s.soll && !s.bezahlt) return;
      h += '<tr><td class="tap" data-act="konto" data-id="' + m.id + '">' + esc(m.name) + (m.aktiv === false ? ' <span class="badge">inaktiv</span>' : '') + '</td><td class="r num">' + euro(s.soll) + '</td><td class="r num">' + euro(s.bezahlt) + '</td>' +
        '<td class="r num ' + (s.offen > 0 ? 'offen' : 'ok') + '">' + (s.offen < 0 ? '+' + euro(-s.offen) + '<br><small>Guthaben</small>' : euro(s.offen)) + '</td><td class="r"><button class="btn small nw" data-act="zahlung" data-id="' + m.id + '" aria-label="Zahlung von ' + esc(m.name) + ' erfassen">+ €</button></td></tr>';
    });
    h += '<tr class="sum"><td>Gesamt</td><td class="r num">' + euro(g.soll) + '</td><td class="r num">' + euro(g.bezahlt) + '</td><td class="r num">' + euro(g.offen) + '</td><td></td></tr></tbody></table></div><p class="hint">Name antippen öffnet die persönliche Seite. „+ €“ erfasst eine Zahlung.</p></div>';

    // Monat
    h += '<div class="card"><h2>Monatsübersicht</h2><input type="month" id="kmonat2" value="' + mon + '">';
    var inM = function (b) { return b.datum && b.datum.slice(0, 7) === mon; };
    h += '<div class="tablewrap" style="margin-top:8px"><table class="eng"><thead><tr><th>Kegler</th><th class="r">Strafen</th><th class="r">Spiele</th><th class="r">Beitr.</th><th class="r">Summe</th></tr></thead><tbody>';
    var t = { st: 0, sp: 0, be: 0 };
    S.members.forEach(function (m) {
      var r = { st: 0, sp: 0, be: 0 };
      S.buchungen.forEach(function (b) { if (b.mid === m.id && inM(b)) { if (b.art === 'strafe') r.st += b.cent; else if (b.art === 'spiel') r.sp += b.cent; else if (b.art === 'beitrag') r.be += b.cent; } });
      if (!r.st && !r.sp && !r.be) return;
      t.st += r.st; t.sp += r.sp; t.be += r.be;
      h += '<tr><td>' + esc(m.name) + '</td><td class="r num">' + euro(r.st) + '</td><td class="r num">' + euro(r.sp) + '</td><td class="r num">' + euro(r.be) + '</td><td class="r num"><b>' + euro(r.st + r.sp + r.be) + '</b></td></tr>';
    });
    h += '<tr class="sum"><td>Gesamt</td><td class="r num">' + euro(t.st) + '</td><td class="r num">' + euro(t.sp) + '</td><td class="r num">' + euro(t.be) + '</td><td class="r num">' + euro(t.st + t.sp + t.be) + '</td></tr></tbody></table></div></div>';

    // Kassenbuch
    var l = S.buchungen.slice().sort(function (x, y) { return (y.datum + y.ts) > (x.datum + x.ts) ? 1 : -1; });
    h += '<div class="card"><h2>Kassenbuch <button class="btn small" data-act="csv">CSV</button></h2>';
    if (!l.length) h += '<p class="muted">Noch keine Buchungen.</p>';
    else {
      h += '<ul class="list">';
      l.slice(0, 60).forEach(function (b) {
        h += '<li><span class="grow">' + esc(mname(b.mid)) + ' · ' + esc(b.text) + '<small>' + esc(datumLang(b.datum)) + ' · ' + artText(b.art) + '</small></span><span class="num' + (b.art === 'zahlung' ? ' ok' : '') + '">' + (b.art === 'zahlung' ? '+' : '') + euro(b.cent) + '</span></li>';
      });
      h += '</ul>' + (l.length > 60 ? '<p class="hint">' + (l.length - 60) + ' ältere Buchungen im CSV-Export.</p>' : '');
    }
    h += '</div>';
    v.innerHTML = h;
    var mm = function (e) { if (e.target.value) { ui.kasseMonat = e.target.value; render(); } };
    var k1 = $('#kmonat'); if (k1) k1.onchange = mm;
    $('#kmonat2').onchange = mm;
  }

  function zahlungDialog(mid) {
    var s = summe(function (b) { return b.mid === mid; });
    dialog('<h2>Zahlung von ' + esc(mname(mid)) + '</h2><p class="sub">Offen: <b class="num">' + euro(s.offen) + '</b></p>' +
      '<label class="field">Betrag (€) <input type="text" inputmode="decimal" name="betrag" required autocomplete="off" value="' + (s.offen > 0 ? centText(s.offen) : '') + '"></label>' +
      '<label class="field">Datum <input type="date" name="datum" value="' + heute() + '"></label>' +
      '<label class="field">Notiz <input type="text" name="notiz" maxlength="60" placeholder="bar, PayPal …"></label>', function (f) {
        var c = centAus(f.betrag.value);
        if (!(c > 0)) { toast('Bitte einen gültigen Betrag eingeben'); return false; }
        var b = buchen({ art: 'zahlung', mid: mid, aid: null, datum: f.datum.value || heute(), key: 'zahlung', text: 'Zahlung' + (f.notiz.value.trim() ? ' (' + f.notiz.value.trim() + ')' : ''), cent: c });
        render();
        toast('Zahlung ' + euro(c) + ' · ' + mname(mid), function () { entfernen(b.id); render(); });
      }, { ok: 'Buchen', init: function (f) { setTimeout(function () { f.betrag.focus(); f.betrag.select(); }, 40); }, keinFokus: true });
  }

  function beitragMonat() {
    var mon = ui.kasseMonat;
    var schon = S.buchungen.filter(function (b) { return b.art === 'beitrag' && b.key === mon; }).map(function (b) { return b.mid; });
    var fehlt = aktive().filter(function (m) { return schon.indexOf(m.id) < 0; });
    if (!fehlt.length) return;
    bestaetigen('Beitrag ' + euro(S.settings.beitrag) + ' für ' + monatName(mon) + ' bei ' + fehlt.length + ' Keglern buchen (' + euro(S.settings.beitrag * fehlt.length) + ')?', function () {
      fehlt.forEach(function (m) { buchen({ art: 'beitrag', mid: m.id, aid: null, datum: mon + '-01', key: mon, text: 'Beitrag ' + monatName(mon), cent: S.settings.beitrag }); });
      render(); toast('Beiträge gebucht');
    }, 'Buchen');
  }
  function beitragAbend() {
    var a = aktuellerAbend(); if (!a) return;
    var ids = beitragFehlt(a); if (!ids.length) return;
    bestaetigen('Beitrag ' + euro(S.settings.beitrag) + ' für ' + ids.map(mname).join(', ') + ' nachbuchen?', function () {
      beitragBuchen(a, ids); render(); toast('Beiträge gebucht');
    }, 'Buchen');
  }

  /* ===== Statistik ===== */
  function zeitFilter() {
    var z = ui.statZeit, m = ui.statMonat;
    if (z === 'monat') return function (b) { return b.datum && b.datum.slice(0, 7) === m; };
    if (z === 'jahr') return function (b) { return b.datum && b.datum.slice(0, 4) === m.slice(0, 4); };
    return null;
  }
  function rangListe(arr, einheit, wert) {
    if (!arr.length) return '<p class="muted">Noch keine Daten.</p>';
    var max = arr[0].n || 1, h = '<ul class="list rang">', platz = 0, vorher = null;
    arr.forEach(function (x, i) {
      if (x.n !== vorher) { platz = i + 1; vorher = x.n; }
      h += '<li class="tap" data-act="person" data-id="' + x.id + '"><span class="platz">' + platz + '</span><span class="grow"><b>' + esc(mname(x.id)) + '</b>' + (x.extra ? '<small>' + esc(x.extra) + '</small>' : '') +
        '<div class="bar"><i style="width:' + Math.round(x.n / max * 100) + '%"></i></div></span><span class="num"><b>' + (wert ? wert(x) : x.n + ' ' + einheit) + '</b></span></li>';
    });
    return h + '</ul>';
  }
  // Monate mit Buchungen oder Abenden, aufsteigend
  // Pudelkönig des Monats: automatisch, meiste Pudel (Gleichstand = mehrere)
  // Titel zählen nur für abgelaufene Monate
  // Vorschlag Kegelkönig: meiste Holz im Schnitt; ohne Ergebnisse: wenigste Strafen je Abend
  // Strafen nach Art als Balkendiagramm (eine Farbe, Werte als Text daneben)
  function artBalken(filter, ohneTop) {
    var rows = S.settings.strafen.map(function (s) {
      var n = 0, c = 0, r = {};
      S.buchungen.forEach(function (b) { if (b.art === 'strafe' && b.key === s.id && (!filter || filter(b))) { n++; c += b.cent; r[b.mid] = (r[b.mid] || 0) + 1; } });
      var top = Object.keys(r).sort(function (a, b) { return r[b] - r[a]; })[0];
      return { name: s.name, n: n, c: c, top: top ? mname(top) + ' ' + r[top] + '×' : '' };
    });
    var max = Math.max.apply(null, rows.map(function (x) { return x.n; }).concat([1]));
    if (!rows.some(function (x) { return x.n; })) return '<p class="muted">Noch keine Strafen.</p>';
    return '<ul class="hbars" role="list">' + rows.map(function (x) {
      return '<li><span class="hl">' + esc(x.name) + '</span><span class="hb" aria-hidden="true"><i style="width:' + (x.n ? Math.max(2, Math.round(x.n / max * 100)) : 0) + '%"></i></span><span class="hv num"><b>' + x.n + '×</b> ' + euro(x.c) + '</span>' +
        (ohneTop || !x.top ? '' : '<small class="ht">meiste: ' + esc(x.top) + '</small>') + '</li>';
    }).join('') + '</ul>';
  }
  // Verlauf je Monat: Strafen und Geldspiele (ohne Beiträge), letzte 12 Monate
  function verlauf() {
    var ms = monateMitDaten().slice(-12);
    if (!ms.length) return '<p class="muted">Noch keine Daten.</p>';
    var d = ms.map(function (m) {
      var r = { m: m, st: 0, sp: 0, ein: 0 };
      S.buchungen.forEach(function (b) { if (b.datum && b.datum.slice(0, 7) === m) { if (b.art === 'strafe') r.st += b.cent; else if (b.art === 'spiel') r.sp += b.cent; else if (b.art === 'zahlung') r.ein += b.cent; } });
      return r;
    });
    var max = Math.max.apply(null, d.map(function (x) { return x.st + x.sp; }).concat([1]));
    var sel = d.find(function (x) { return x.m === ui.balken; }) || d[d.length - 1];
    var h = '<p class="balkeninfo"><b>' + esc(monatName(sel.m)) + ':</b> <span class="num">' + euro(sel.st + sel.sp) + '</span> <span class="muted">(Strafen ' + euro(sel.st) + ', Spiele ' + euro(sel.sp) + ')</span></p>';
    h += '<div class="vbars" role="list">' + d.map(function (x) {
      var w = x.st + x.sp;
      return '<button type="button" role="listitem" class="vb' + (x === sel ? ' on' : '') + '" data-act="balken" data-m="' + x.m + '" aria-label="' + esc(monatName(x.m)) + ': ' + euro(w) + '" title="' + esc(monatName(x.m)) + ': ' + euro(w) + '">' +
        '<span class="vbw"><i style="height:' + (w ? Math.max(3, Math.round(w / max * 100)) : 0) + '%"></i></span><small>' + MONATE[+x.m.slice(5) - 1].slice(0, 3) + '</small></button>';
    }).join('') + '</div>';
    h += '<details><summary>Als Tabelle</summary><div class="tablewrap"><table class="eng"><thead><tr><th>Monat</th><th class="r">Strafen</th><th class="r">Spiele</th><th class="r">Eingänge</th></tr></thead><tbody>' +
      d.slice().reverse().map(function (x) { return '<tr><td>' + esc(monatName(x.m)) + '</td><td class="r num">' + euro(x.st) + '</td><td class="r num">' + euro(x.sp) + '</td><td class="r num">' + euro(x.ein) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
    return h;
  }
  function rStat() {
    var v = $('#view-stat');
    var mon = ui.statMonat;
    var h = '<input type="month" id="smonat" value="' + mon + '" aria-label="Monat für Könige" class="monatwahl">';
    // Kegelkönig des Monats
    var k = S.koenige[mon], vs = koenigVorschlag(mon);
    h += '<div class="card"><h2>Kegelkönig ' + esc(monatName(mon)) + '</h2>';
    if (k) h += '<div class="koenig"><div class="grow"><small>Kegelkönig · bestätigt</small><b>' + esc(mname(k)) + '</b></div><button class="btn small" data-act="koenig">Ändern</button></div>';
    else if (vs) h += '<div class="koenig vorschlag"><div class="grow"><small>Vorschlag aus den Daten</small><b>' + esc(mname(vs.mid)) + '</b><span class="sub">' + esc(vs.grund) + '</span></div></div>' +
      '<div class="aktionen" style="margin:0"><button class="btn pri" data-act="koenig-ok">Bestätigen</button><button class="btn" data-act="koenig">Anderen wählen</button></div>';
    else h += '<p class="muted">Noch kein Kegelabend in diesem Monat.</p><button class="btn block" data-act="koenig"' + (S.members.length ? '' : ' disabled') + '>Trotzdem festlegen</button>';
    var hist = Object.keys(S.koenige).filter(function (m) { return S.koenige[m]; }).sort().reverse();
    if (hist.length) {
      h += '<h3>Bisherige Kegelkönige</h3><ul class="list">';
      hist.forEach(function (m) { h += '<li><span class="grow">' + esc(monatName(m)) + '</span><b>' + esc(mname(S.koenige[m])) + '</b></li>'; });
      h += '</ul>';
    }
    h += '</div>';

    // Pudelkönig des Monats (automatisch)
    var pk = pudelKoenigMonat(mon);
    h += '<div class="card"><h2>Pudelkönig ' + esc(monatName(mon)) + '</h2>';
    if (pk) h += '<div class="koenig pudel"><div class="grow"><small>Pudelkönig · automatisch · meiste Pudel' + (mon === heute().slice(0, 7) ? ' · Monat läuft' : '') + '</small><b>' + esc(pk.ids.map(mname).join(' & ')) + '</b></div><b class="num">' + pk.n + ' Pudel</b></div>';
    else h += '<p class="muted">Kein Pudel in diesem Monat.</p>';
    var phist = monateMitDaten().slice().reverse().map(function (m) { return { m: m, p: pudelKoenigMonat(m) }; }).filter(function (x) { return x.p; });
    if (phist.length) {
      h += '<h3>Pudelkönige je Monat</h3><ul class="list">';
      phist.forEach(function (x) { h += '<li><span class="grow">' + esc(monatName(x.m)) + (x.m === heute().slice(0, 7) ? ' <span class="badge">läuft</span>' : '') + '</span><b>' + esc(x.p.ids.map(mname).join(' & ')) + '</b><span class="num muted">' + x.p.n + '</span></li>'; });
      h += '</ul>';
    }
    h += '</div>';

    h += '<div class="card"><h2>Bester Kegler</h2><p class="sub">nach Anzahl der Königstitel · antippen für die persönliche Seite</p>' +
      rangListe(koenigRang().map(function (x) { return { id: x.id, n: x.n, extra: x.monate.map(monatName).join(', ') }; }), '', function (x) { return mz(x.n, 'Titel', 'Titel'); }) + '</div>';

    h += '<div class="card"><h2>Verlauf je Monat</h2><p class="sub">Strafen und Spiele, ohne Beiträge · Balken antippen</p>' + verlauf() + '</div>';

    // Zeitraum
    var z = ui.statZeit;
    h += '<div class="seg" role="tablist" aria-label="Zeitraum">' + [['monat', MONATE[+mon.slice(5) - 1]], ['jahr', 'Jahr ' + mon.slice(0, 4)], ['gesamt', 'Gesamt']].map(function (x) { return '<button data-act="zeit" data-z="' + x[0] + '" class="' + (z === x[0] ? 'on' : '') + '" role="tab" aria-selected="' + (z === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var f = zeitFilter();
    var zt = z === 'monat' ? monatName(mon) : z === 'jahr' ? 'Jahr ' + mon.slice(0, 4) : 'seit Beginn';
    h += '<div class="card"><h2>Strafen nach Art</h2><p class="sub">' + esc(zt) + '</p>' + artBalken(f) + '</div>';
    var pr = pudelRang(f);
    h += '<div class="card"><h2>Pudel-Rangliste</h2><p class="sub">' + esc(zt) + '</p>' + rangListe(pr, 'Pudel') + '</div>';
    var st = {};
    S.buchungen.forEach(function (b) { if (b.art === 'strafe' && (!f || f(b))) st[b.mid] = (st[b.mid] || 0) + b.cent; });
    var sa = Object.keys(st).map(function (id) { return { id: id, n: st[id] }; }).sort(function (a, b) { return b.n - a.n; });
    h += '<div class="card"><h2>Strafen-Rangliste</h2><p class="sub">Summe der Strafen · ' + esc(zt) + '</p>' + rangListe(sa, '', function (x) { return euro(x.n); }) + '</div>';
    // Anwesenheit
    var ab = S.abende.filter(function (a) { return !f || f({ datum: a.datum }); });
    var an = S.members.map(function (m) { return { id: m.id, n: ab.filter(function (a) { return a.anwesend.indexOf(m.id) >= 0; }).length }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; });
    h += '<div class="card"><h2>Anwesenheit</h2><p class="sub">' + ab.length + (ab.length === 1 ? ' Kegelabend' : ' Kegelabende') + ' · ' + esc(zt) + '</p>' + rangListe(an, '', function (x) { return x.n + ' / ' + ab.length; }) + '</div>';
    v.innerHTML = h;
    $('#smonat').onchange = function (e) { if (e.target.value) { ui.statMonat = e.target.value; render(); } };
  }

  function koenigDialog() {
    var mon = ui.statMonat, cur = S.koenige[mon] || '', vs = koenigVorschlag(mon);
    dialog('<h2>Kegelkönig ' + esc(monatName(mon)) + '</h2>' + (vs ? '<p class="sub">Vorschlag: ' + esc(mname(vs.mid)) + ' – ' + esc(vs.grund) + '</p>' : '') +
      '<label class="field">Kegler <select name="mid"><option value="">– keiner –</option>' +
      S.members.map(function (m) { return '<option value="' + m.id + '"' + (m.id === (cur || (vs && vs.mid)) ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('') + '</select></label>', function (f) {
        if (f.mid.value) S.koenige[mon] = f.mid.value; else delete S.koenige[mon];
        speichern(); render();
        if (f.mid.value) toast(mname(f.mid.value) + ' ist Kegelkönig ' + monatName(mon));
      });
  }

  /* ===== Mehr ===== */
  function rMehr() {
    var v = $('#view-mehr'), st = S.settings;
    var h = '<div class="card"><h2>Kegler <button class="btn small pri" data-act="kegler-neu">+ Kegler</button></h2>';
    if (!S.members.length) h += '<p class="muted">Noch keine Kegler.</p>';
    h += '<ul class="list">';
    S.members.forEach(function (m) {
      h += '<li><span class="grow">' + esc(m.name) + (m.aktiv === false ? ' <span class="badge">inaktiv</span>' : '') + '</span><button class="btn small" data-act="kegler-bearb" data-id="' + m.id + '">Bearbeiten</button></li>';
    });
    h += '</ul></div>';

    h += '<div class="card"><h2>Strafenkatalog <button class="btn small" data-act="strafe-neu">+ Strafe</button></h2><ul class="list">';
    st.strafen.forEach(function (s, i) {
      h += '<li><span class="grow">' + esc(s.name) + (s.gross ? ' <span class="badge red">breit</span>' : '') + '</span><span class="num">' + euro(s.cent) + '</span>' +
        '<button class="btn small" data-act="strafe-hoch" data-i="' + i + '" aria-label="nach oben"' + (i ? '' : ' disabled') + '>↑</button><button class="btn small" data-act="strafe-bearb" data-i="' + i + '">Bearbeiten</button></li>';
    });
    h += '</ul><p class="hint">Neue Beträge gelten für neue Buchungen; bereits gebuchte Strafen behalten ihren Betrag.</p></div>';

    h += '<div class="card"><h2>Spiele mit Betrag <button class="btn small" data-act="spiel-neu">+ Spiel</button></h2><ul class="list">';
    st.spiele.forEach(function (s, i) { h += '<li><span class="grow">' + esc(s.name) + '</span><button class="btn small warn" data-act="spiel-weg" data-i="' + i + '">Entfernen</button></li>'; });
    h += '</ul><p class="hint">Betrag wird bei jedem Spiel frei eingegeben.</p></div>';

    h += '<div class="card"><h2>Club und Beitrag</h2>' +
      '<label class="field">Clubname <input type="text" id="set-club" maxlength="40" value="' + esc(st.club) + '"></label>' +
      '<label class="field">Grundbeitrag je Kegler (€) <input type="text" inputmode="decimal" id="set-beitrag" value="' + centText(st.beitrag) + '"></label>' +
      '<div class="field">Beitrag gilt</div><div class="seg">' + [['monat', 'pro Monat'], ['abend', 'pro Abend']].map(function (x) { return '<button data-act="periode" data-p="' + x[0] + '" class="' + (st.periode === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="field">Bildschirm während eines laufenden Abends</div><div class="seg">' + [[true, 'bleibt an'], [false, 'normal']].map(function (x) { return '<button data-act="' + (st.wach === x[0] ? '' : 'wach') + '" class="' + (st.wach === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="field">Darstellung</div><div class="seg">' + [['auto', 'Automatisch'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(function (x) { return '<button data-act="theme" data-t="' + x[0] + '" class="' + (st.theme === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div>';

    var tage = S.backupTs ? Math.floor((Date.now() - S.backupTs) / 864e5) : null;
    var mahnen = S.buchungen.length && !S.demo && (tage == null || tage >= 14);
    h += '<div class="card"><h2>Daten und zweiter Kassenwart</h2><p class="sub">Alles bleibt auf diesem Gerät, ohne Konto und ohne Server.</p>' +
      (mahnen ? '<p class="mahnung">' + (tage == null ? 'Noch kein Backup gezogen.' : 'Letztes Backup vor ' + tage + ' Tagen.') + ' Bitte sichern oder an den zweiten Kassenwart senden.</p>' : (S.backupTs ? '<p class="hint">Letztes Backup: ' + esc(new Date(S.backupTs).toLocaleDateString('de-DE')) + '</p>' : '')) +
      '<button class="btn pri block" style="margin-top:10px" data-act="backup-teilen">Backup senden (z. B. an zweiten Kassenwart)</button>' +
      '<div class="aktionen" style="margin-top:8px">' +
      '<button class="btn" data-act="json">Backup speichern</button><button class="btn" data-act="csv">Kassenbuch (CSV)</button>' +
      '<button class="btn" data-act="import">Backup/CSV einlesen</button>' + (S.demo ? '<button class="btn" data-act="demo-weg">Beispieldaten löschen</button>' : '<button class="btn" data-act="demo">Beispielclub</button>') + '</div>' +
      '<p class="hint">Der zweite Kassenwart liest das Backup unter „Backup/CSV einlesen“ ein und wählt „Zusammenführen“ (Buchungen beider Geräte bleiben erhalten) oder „Ersetzen“.</p>' +
      '<button class="btn warn block" style="margin-top:10px" data-act="reset">Alle Daten löschen</button>' +
      '<p class="hint">' + S.members.length + ' Kegler · ' + S.abende.length + (S.abende.length === 1 ? ' Abend · ' : ' Abende · ') + S.buchungen.length + (S.buchungen.length === 1 ? ' Buchung' : ' Buchungen') + '</p></div>';
    var standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (!standalone) {
      var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      h += '<div class="card"><h2>Als App installieren</h2>' + (installEvt ? '<button class="btn pri block" data-act="installieren">Kegler installieren</button>' :
        '<p class="sub">' + (ios ? 'In Safari unten auf Teilen tippen, dann „Zum Home-Bildschirm“.' : 'Im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.') + ' Danach startet Kegler wie eine App und läuft auch ohne Netz.</p>') + '</div>';
    }
    h += '<p class="hint" style="text-align:center">Kegler · Prototyp Stufe 2 · ohne Konto, ohne Tracking, offline nutzbar</p>';
    v.innerHTML = h;
    $('#set-club').onchange = function (e) { st.club = e.target.value.trim() || 'Kegler'; speichern(); render(); };
    $('#set-beitrag').onchange = function (e) {
      var c = centAus(e.target.value);
      if (c >= 0) { st.beitrag = c; speichern(); render(); toast('Beitrag: ' + euro(c)); } else { toast('Ungültiger Betrag'); render(); }
    };
  }

  function keglerDialog(m) {
    var neu = !m;
    dialog('<h2>' + (neu ? 'Kegler anlegen' : 'Kegler bearbeiten') + '</h2><label class="field">Name <input type="text" name="name" required maxlength="30" value="' + esc(m ? m.name : '') + '" autocomplete="off"></label>' +
      (neu ? '<p class="hint">Mehrere auf einmal: Namen mit Komma trennen.</p>' : '<label class="row" style="gap:10px;margin:6px 0"><input type="checkbox" name="aktiv"' + (m.aktiv === false ? '' : ' checked') + ' style="width:22px;height:22px"> aktiv (erscheint am Abend und bei Beiträgen)</label>'),
      function (f) {
        var n = f.name.value.trim(); if (!n) return false;
        if (neu) {
          n.split(',').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) {
            var mm = { id: uid(), name: x, aktiv: true }; S.members.push(mm);
            var a = aktuellerAbend(); if (a && a.datum === heute()) a.anwesend.push(mm.id);
          });
        } else { m.name = n; m.aktiv = f.aktiv.checked; }
        speichern(); render();
      });
  }
  function strafeDialog(i) {
    var s = i == null ? null : S.settings.strafen[i];
    dialog('<h2>' + (s ? 'Strafe bearbeiten' : 'Neue Strafe') + '</h2><label class="field">Name <input type="text" name="name" required maxlength="30" value="' + esc(s ? s.name : '') + '"></label>' +
      '<label class="field">Betrag (€) <input type="text" inputmode="decimal" name="betrag" required value="' + (s ? centText(s.cent) : '0,20') + '"></label>' +
      '<label class="row" style="gap:10px;margin:6px 0"><input type="checkbox" name="gross"' + (s && s.gross ? ' checked' : '') + ' style="width:22px;height:22px"> breiter Knopf (über die ganze Zeile)</label>' +
      (s ? '<button type="button" class="btn warn small" id="strafeweg">Aus dem Katalog nehmen</button>' : ''),
      function (f) {
        var c = centAus(f.betrag.value), n = f.name.value.trim();
        if (!n || !(c >= 0)) { toast('Name und gültigen Betrag eingeben'); return false; }
        if (s) { s.name = n; s.cent = c; s.gross = f.gross.checked; }
        else S.settings.strafen.push({ id: 's' + uid(), name: n, cent: c, gross: f.gross.checked });
        speichern(); render();
      }, {
        init: function (f) {
          var w = f.querySelector('#strafeweg');
          if (w) w.onclick = function () {
            $('#dlg').close();
            bestaetigen('„' + s.name + '“ aus dem Katalog nehmen? Bereits gebuchte Strafen bleiben in Kasse und Statistik erhalten.', function () {
              S.settings.strafen.splice(i, 1); speichern(); render();
            }, 'Entfernen');
          };
        }
      });
  }

  /* ---------- Export / Import ---------- */
  function datei(name, inhalt, typ) {
    var blob = new Blob([inhalt], { type: typ });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function stempel() { var d = new Date(); return heute() + '-' + pad(d.getHours()) + pad(d.getMinutes()); }
  function importDatei(file) {
    var r = new FileReader();
    r.onload = function () {
      var t = String(r.result);
      try {
        if (/^\s*\{/.test(t)) {
          var d = importJSON(t);
          var ersetzen = function () {
            localStorage.setItem(KEY + '.vorImport', JSON.stringify(S));
            S = d; normalisieren(); speichern(); ui.aid = null; ui.undo = []; ui.person = null; render(); toast('Backup eingespielt');
          };
          if (!S.members.length && !S.buchungen.length) { ersetzen(); return; }
          dialog('<h2>Backup einlesen</h2><p>' + esc(d.settings.club || 'Kegler') + ': ' + d.members.length + ' Kegler, ' + (d.abende || []).length + ' Abende, ' + d.buchungen.length + ' Buchungen.</p>' +
            '<p><b>Zusammenführen:</b> Buchungen, Kegler und Abende aus dem Backup kommen dazu, was hier schon ist, bleibt. Gut für zwei Kassenwarte.</p>' +
            '<p><b>Ersetzen:</b> Die Daten auf diesem Gerät werden durch das Backup ersetzt.</p>' +
            '<button type="button" class="btn warn block" id="ersetzen">Ersetzen</button>', function () {
              localStorage.setItem(KEY + '.vorImport', JSON.stringify(S));
              var msg = zusammenfuehren(d); render(); toast(msg);
            }, { ok: 'Zusammenführen', keinFokus: true, init: function (f) { f.querySelector('#ersetzen').onclick = function () { $('#dlg').close(); ersetzen(); }; } });
        } else { var msg = importCSV(t); render(); toast(msg); }
      } catch (e) { toast('Import fehlgeschlagen: ' + e.message); }
    };
    r.readAsText(file, 'utf-8');
  }

  function backupName() { return 'kegler-backup-' + stempel() + '.json'; }
  // Backup über das Teilen-Menü senden (Datei), sonst als Download speichern.
  function backupTeilen() {
    S.backupTs = Date.now(); speichern();
    var inhalt = K.exportJSON(S), name = backupName();
    var file = null;
    try { file = new File([inhalt], name, { type: 'application/json' }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: S.settings.club + ' – Backup', text: 'Kegler-Backup vom ' + stand() + '. In Kegler unter Mehr → „Backup/CSV einlesen“ öffnen.' })
        .then(function () { toast('Backup gesendet'); }, function (e) { if (!e || e.name !== 'AbortError') { datei(name, inhalt, 'application/json'); toast('Teilen nicht möglich – Backup gespeichert'); } });
    } else {
      datei(name, inhalt, 'application/json');
      toast('Backup gespeichert – Datei per Mail oder Messenger senden');
    }
    render();
  }
  // Zwei Kassenwarte: Backup des anderen Geräts dazunehmen, nichts überschreiben.

  /* ---------- Beispielclub ---------- */
  function demo() {
    var go = function () {
      if (S.members.length || S.buchungen.length) localStorage.setItem(KEY + '.vorBeispiel', JSON.stringify(S));
      S = standard(); normalisieren();
      S.demo = true;
      S.settings.club = 'KC Alle Neune';
      var namen = ['Hans', 'Uschi', 'Klaus', 'Gabi', 'Werner', 'Moni'];
      S.members = namen.map(function (n, i) { return { id: 'demo' + i, name: n, aktiv: true }; });
      var ids = S.members.map(function (m) { return m.id; });
      // 3 Freitage im Abstand von 5 Wochen (immer verschiedene Monate), der letzte vor heute
      var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 1);
      while (d.getDay() !== 5) d.setDate(d.getDate() - 1);
      var tage = [70, 35, 0].map(function (k) { var x = new Date(d); x.setDate(x.getDate() - k); return heuteVon(x); });
      var fehlt = [null, 'demo5', 'demo4'];
      var seed = 20261213; var rnd = function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      tage.forEach(function (ds, ai) {
        var anw = ids.filter(function (id) { return id !== fehlt[ai]; });
        var a = { id: 'demoabend' + ai, datum: ds, anwesend: anw, holz: {}, zu: Date.parse(ds + 'T23:15:00') }; S.abende.push(a);
        var ts = Date.parse(ds + 'T19:30:00');
        anw.forEach(function (mid, mi) {
          a.holz[mid] = 250 + Math.floor(rnd() * 130);
          S.settings.strafen.forEach(function (s) {
            var n = Math.floor(rnd() * (s.id === 'pudel' ? 4 + mi % 3 : s.id === 'verloren' ? 3 : 2));
            for (var j = 0; j < n; j++) S.buchungen.push({ id: uid(), art: 'strafe', mid: mid, aid: a.id, datum: ds, key: s.id, text: s.name, cent: s.cent, ts: ts += 37000 });
          });
        });
        anw.slice(0, 3).forEach(function (mid) { S.buchungen.push({ id: uid(), art: 'spiel', mid: mid, aid: a.id, datum: ds, key: 'Bingo', text: 'Bingo', cent: 100, ts: ts += 60000 }); });
        if (ai === 1) anw.slice(2).forEach(function (mid) { S.buchungen.push({ id: uid(), art: 'spiel', mid: mid, aid: a.id, datum: ds, key: 'Teamkegeln', text: 'Teamkegeln', cent: 50, ts: ts += 60000 }); });
        var mon = ds.slice(0, 7);
        ids.forEach(function (mid) { S.buchungen.push({ id: uid(), art: 'beitrag', mid: mid, aid: null, datum: mon + '-01', key: mon, text: 'Beitrag ' + monatName(mon), cent: S.settings.beitrag, ts: Date.parse(mon + '-01T10:00:00') }); });
      });
      // Kegelkönige der beiden älteren Monate nach Vorschlag bestätigt, aktueller Monat offen
      tage.slice(0, 2).forEach(function (ds) { var v = koenigVorschlag(ds.slice(0, 7)); if (v) S.koenige[ds.slice(0, 7)] = v.mid; });
      ids.slice(0, 4).forEach(function (mid) { S.buchungen.push({ id: uid(), art: 'zahlung', mid: mid, aid: null, datum: tage[2], key: 'zahlung', text: 'Zahlung (bar)', cent: 5000, ts: Date.parse(tage[2] + 'T23:00:00') }); });
      ui.aid = null; ui.mid = null; ui.undo = []; ui.person = null; ui.statMonat = tage[2].slice(0, 7); ui.kasseMonat = ui.statMonat;
      speichern(); render(); toast('Beispielclub geladen');
    };
    if (S.buchungen.length || S.members.length) bestaetigen('Beispielclub laden? Deine aktuellen Daten werden beiseitegelegt und mit „Beispieldaten löschen“ wiederhergestellt.', go, 'Laden'); else go();
  }
  function demoWeg() {
    var vorher = localStorage.getItem(KEY + '.vorBeispiel');
    bestaetigen('Beispieldaten löschen?' + (vorher ? ' Deine vorherigen Daten werden wiederhergestellt.' : ' Danach fängst du mit einem leeren Club an.'), function () {
      S = vorher ? JSON.parse(vorher) : standard(); normalisieren(); delete S.demo;
      if (vorher) localStorage.removeItem(KEY + '.vorBeispiel');
      ui.aid = null; ui.mid = null; ui.undo = []; ui.person = null; ui.tab = 'abend';
      document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === 'abend'); });
      speichern(); render(); toast('Beispieldaten gelöscht');
    }, 'Löschen');
  }
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; if (ui.tab === 'mehr') render(); });

  /* ---------- Ereignisse ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab]');
    if (t) {
      ui.tab = t.dataset.tab; ui.person = null;
      document.querySelectorAll('.tabs button').forEach(function (b) { var on = b === t; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
      render(); window.scrollTo(0, 0); return;
    }
    var el = e.target.closest('[data-act]');
    if (!el || el.closest('dialog')) return;
    var id = el.dataset.id, i = el.dataset.i != null ? +el.dataset.i : null;
    switch (el.dataset.act) {
      case 'kegler-neu': keglerDialog(null); break;
      case 'kegler-bearb': keglerDialog(mitglied(id)); break;
      case 'kegler-wahl': ui.mid = id; haptik(); render(); break;
      case 'kegler-detail': keglerDetail(id, true); break;
      case 'konto': case 'person': ui.person = id; render(); window.scrollTo(0, 0); break;
      case 'person-zurueck': ui.person = null; render(); window.scrollTo(0, 0); break;
      case 'kassenstand': textDialog('Kassenstand', kassenstandText()); break;
      case 'kontoauszug': textDialog('Kontoauszug ' + mname(id), kontoText(id)); break;
      case 'abschliessen': abschliessen(); break;
      case 'holz': holzDialog(); break;
      case 'koenig-ok': (function () { var v = koenigVorschlag(ui.statMonat); if (v) { S.koenige[ui.statMonat] = v.mid; speichern(); render(); toast(mname(v.mid) + ' ist Kegelkönig ' + monatName(ui.statMonat)); } })(); break;
      case 'balken': ui.balken = el.dataset.m; render(); break;
      case 'backup-teilen': backupTeilen(); break;
      case 'demo-weg': demoWeg(); break;
      case 'wach': S.settings.wach = !S.settings.wach; speichern(); render(); break;
      case 'installieren': if (installEvt) { installEvt.prompt(); installEvt = null; render(); } break;
      case 'strafe': strafeTippen(id, el); break;
      case 'undo': undoLetzte(); break;
      case 'spiel': spielDialog(); break;
      case 'abend-neu': abendDialog(null); break;
      case 'abend-bearb': (function (a) { wennOffen(a, function () { abendDialog(a); }); })(aktuellerAbend()); break;
      case 'abend-wahl': abendWahl(); break;
      case 'bericht': bericht(); break;
      case 'beitrag-abend': beitragAbend(); break;
      case 'beitrag-monat': beitragMonat(); break;
      case 'zahlung': zahlungDialog(id); break;
      case 'buchung-weg': buchungWeg(id); break;
      case 'koenig': koenigDialog(); break;
      case 'zeit': ui.statZeit = el.dataset.z; render(); break;
      case 'strafe-neu': strafeDialog(null); break;
      case 'strafe-bearb': strafeDialog(i); break;
      case 'strafe-hoch': if (i > 0) { var l = S.settings.strafen; l.splice(i - 1, 0, l.splice(i, 1)[0]); speichern(); render(); } break;
      case 'spiel-neu':
        dialog('<h2>Neues Spiel mit Betrag</h2><label class="field">Name <input type="text" name="name" required maxlength="40"></label>', function (f) {
          var n = f.name.value.trim(); if (!n) return false;
          if (!S.settings.spiele.some(function (x) { return x.name === n; })) S.settings.spiele.push({ id: 'sp-' + uid(), name: n }); speichern(); render();
        }); break;
      case 'spiel-weg': S.settings.spiele.splice(i, 1); speichern(); render(); break;
      case 'periode': S.settings.periode = el.dataset.p; speichern(); render(); toast(el.dataset.p === 'abend' ? 'Beitrag pro Abend: wird beim Abschließen für die Anwesenden gebucht' : 'Beitrag pro Monat: unter Kasse je Monat buchen'); break;
      case 'theme': S.settings.theme = el.dataset.t; speichern(); render(); break;
      case 'json': S.backupTs = Date.now(); speichern(); datei(backupName(), K.exportJSON(S), 'application/json'); toast('Backup gespeichert'); render(); break;
      case 'csv': datei('kegler-kassenbuch-' + stempel() + '.csv', csvText(), 'text/csv;charset=utf-8'); toast('Kassenbuch exportiert'); break;
      case 'import': $('#filein').value = ''; $('#filein').click(); break;
      case 'demo': demo(); break;
      case 'reset':
        bestaetigen('Alle Kegler, Abende, Buchungen und Könige auf diesem Gerät löschen? Ohne Backup ist das endgültig.', function () {
          localStorage.setItem(KEY + '.vorLoeschen', JSON.stringify(S));
          S = standard(); normalisieren(); speichern(); ui.aid = null; ui.mid = null; ui.undo = []; ui.person = null; render(); toast('Daten gelöscht');
        }, 'Alles löschen'); break;
    }
  });
  $('#filein').onchange = function (e) { if (e.target.files[0]) importDatei(e.target.files[0]); };

  // Test- und Wartungszugang (nur lokal im Browser)
  window.kegler = { state: function () { return S; }, summe: summe, csvText: csvText, importCSV: function (t) { var m = importCSV(t); render(); return m; }, centAus: centAus,
    zusammenfuehren: function (d) { var m = zusammenfuehren(d); render(); return m; }, koenigVorschlag: koenigVorschlag, pudelKoenigMonat: pudelKoenigMonat, kontoText: kontoText, kassenstandText: kassenstandText, berichtText: berichtText };

  laden(); render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
