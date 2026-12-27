/* Kegler 1.0 – Oberfläche der Web-App. Ohne Bibliotheken, Daten nur lokal (localStorage), Beträge in Cent.
   Rechnen: kern.js (Kasse), spiele.js (Spiele, Planer, Abzeichen), speicher.js (Öffnen und Übernehmen). Nutzertexte gehen immer durch esc(). */
(function () {
  'use strict';

  var Sp = window.KeglerSpiele, D = window.KeglerDaten, G = window.KeglerGrafik, Sr = window.KeglerSpeicher;
  var KEY = Sr.KEY;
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
    undo: ic('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    haken: ic('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), krone: ic('<path d="M4 18h16l1.5-10-5.5 4L12 5 8 12 2.5 8Z"/>'),
    zahnrad: ic('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
    zu: ic('<path d="M6 6l12 12M18 6 6 18"/>'), zurueck: ic('<path d="m14.5 5-7 7 7 7"/>'), weiter: ic('<path d="m9 5 7 7-7 7"/>'),
    frage: ic('<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4"/><path d="M12 17.6v.1"/>'), plus: ic('<path d="M12 5v14M5 12h14"/>'),
    minus: ic('<path d="M5 12h14"/>'), weg: ic('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>'), misch: ic('<path d="M4 7h3l9 10h4M4 17h3l2.5-2.8M14 9.3 16 7h4M18 4.5 20.5 7 18 9.500M18 14.5l2.500 2.500-2.500 2.500"/>'),
    pfeil: ic('<path d="M6 5v7h12M14 8l4 4-4 4"/>'), sanduhr: ic('<path d="M7 3h10M7 21h10M8 3v3.500L16 17.500V21M16 3v3.500L8 17.500V21"/>')
  };
  function ic(p) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + p + '</svg>'; }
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
    var n = K.importCSV(S, t); if (!speichern()) return 'Nicht gespeichert';
    return mz(n.neu, 'Buchung', 'Buchungen') + ' übernommen' + (n.doppelt ? ', ' + n.doppelt + ' schon vorhanden' : '') + (n.fehler ? ', ' + mz(n.fehler, 'Zeile', 'Zeilen') + ' fehlerhaft' : '');
  }
  function importJSON(t) { return K.importJSON(t); }
  function zusammenfuehren(d) {
    var n = K.zusammenfuehren(S, d); if (!speichern()) return 'Nicht gespeichert';
    return 'Neu dazu: ' + mz(n.buchungen, 'Buchung', 'Buchungen') + ', ' + n.kegler + ' Kegler, ' + mz(n.abende, 'Abend', 'Abende') + (n.konflikte ? ' · ' + mz(n.konflikte, 'Kegelkönig', 'Kegelkönige') + ' abweichend, hier behalten' : '');
  }

  var S, zustand = { status: 'neu' }, letzter = null, dateiGesichert = false;
  function laden() {
    var store; try { store = window.localStorage; } catch (e) { store = { getItem: function () { throw e; } }; }
    zustand = Sr.oeffne(store); S = zustand.S;
    letzter = zustand.status === 'umgestellt' ? store.getItem(KEY) : zustand.roh;
  }
  // Andere Seite derselben App hat gespeichert: deren Stand übernehmen, statt ihn später zu überschreiben.
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY || !e.newValue || e.newValue === letzter) return;
    try {
      var d = Sr.lesen(e.newValue);
      // Eine noch offene Seite der alten Fassung hat gespeichert: ihre Buchungen dazunehmen, hier nichts verlieren.
      if (!d.umgestellt && S.umgestellt) { K.zusammenfuehren(S, d); speichern(); render(); return; }
      S = d; letzter = e.newValue; zustand.status = 'ok'; ui.undo = []; render();
    } catch (x) { /* fremder Text: nichts tun */ }
  });
  var istZu = function (a) { return !!(a && a.zu); };
  // Abgeschlossene Abende nur nach Rückfrage ändern; die Rückfrage öffnet den Abend wieder.
  function wennOffen(a, fn) {
    if (!istZu(a)) { fn(); return; }
    bestaetigen('Der Kegelabend vom ' + datumLang(a.datum) + ' ist abgeschlossen. Trotzdem ändern? Er wird dafür wieder geöffnet und muss danach neu abgeschlossen werden.', function () {
      a.zu = null; speichern(); render(); setTimeout(fn, 60);
    }, 'Wieder öffnen');
  }
  var persistGefragt = false;
  // Schreibt den Stand. Klappt es nicht, gilt wieder der letzte gespeicherte Stand; es geht nie etwas halb Fertiges in den Speicher.
  function speichern() {
    if (zustand.status === 'unlesbar') return false;
    if (zustand.status === 'gesperrt') return true;   // Hinweis steht dauerhaft oben
    if (zustand.status === 'alt') {
      try { Sr.kopieAblegen(localStorage, zustand.roh); } catch (e) { if (!dateiGesichert) { zuruecknehmen('kopie'); return false; } }
      S.umgestellt = Date.now();
    }
    if (!Sr.speichere(localStorage, S)) { zuruecknehmen('voll'); return false; }
    letzter = localStorage.getItem(KEY); zustand.status = 'ok';
    // Browser bitten, die Daten nicht automatisch zu räumen (v. a. iOS)
    if (!persistGefragt && S.buchungen.length && navigator.storage && navigator.storage.persist) { persistGefragt = true; navigator.storage.persist().catch(function () {}); }
    return true;
  }
  function zuruecknehmen(warum) {
    S = letzter ? Sr.lesen(letzter) : Sr.neu();
    setTimeout(function () {
      render(); $('#toast').hidden = true;
      if (warum === 'kopie') { ohneKopie(); return; }
      dialog('<h2>Nicht gespeichert</h2><p>Die letzte Änderung ließ sich nicht sichern und wurde zurückgenommen. Alles davor ist noch da. Ist auf dem Gerät noch Speicher frei?</p>', null, { abbrechen: 'OK', keinFokus: true });
    }, 90);
  }
  function ohneKopie() {
    dialog('<h2>Erst eine Kopie sichern</h2><p>Für die Sicherheitskopie eurer bisherigen Daten ist im Browser kein Platz. Darum wurde noch nichts geändert. Speichert den alten Stand als Datei, danach könnt ihr normal weitermachen.</p>', function () { rohSpeichern(); },
      { ok: 'Als Datei speichern', keinFokus: true });
  }
  function rohSpeichern() {
    datei('kegler-alter-stand-' + stempel() + '.json', zustand.roh, 'application/json');
    dateiGesichert = true; render(); toast('Alter Stand als Datei gespeichert');
  }

  var ui = { tab: 'heute', kasse: 'heute', seiten: [], aid: null, mid: null, statZeit: 'gesamt', statMonat: heute().slice(0, 7), kasseMonat: heute().slice(0, 7), undo: [], balken: null,
    filter: { art: null, gefuehrt: false, kurz: false, passend: false, suche: '' }, gefallen: 0, pudel: false, titel: true };

  var mitglied = function (id) { return S.members.find(function (m) { return m.id === id; }); };
  var mname = function (id) { var m = mitglied(id); return m ? m.name : '–'; };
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
  function toast(text, undoFn, knopf) {
    var t = $('#toast');
    t.innerHTML = '<span>' + esc(text) + '</span>' + (undoFn ? '<button type="button" id="toastundo">' + (knopf || 'Rückgängig') + '</button>' : '');
    t.hidden = false;
    if (undoFn) $('#toastundo').onclick = function () { undoFn(); t.hidden = true; };
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, undoFn ? 6000 : 2600);
  }

  /* ---------- Dialog ---------- */
  function dialog(html, onOk, opts) {
    opts = opts || {};
    var d = $('#dlg'), f = $('#dlgform');
    if (d.open) d.close();
    // OK steht im DOM zuerst (Enter = OK), wird per CSS rechts angezeigt.
    f.innerHTML = html + '<div class="dlgbtns">' + (onOk ? '<button class="btn pri" value="ok" type="submit">' + (opts.ok || 'Speichern') + '</button>' : '') +
      (opts.ohneAbbrechen ? '' : '<button class="btn" value="cancel" type="submit" formnovalidate>' + (opts.abbrechen || 'Abbrechen') + '</button>') + '</div>';
    f.onsubmit = function (e) {
      var v = e.submitter ? e.submitter.value : 'ok';
      if (v === 'ok' && onOk) { e.preventDefault(); if (onOk(f) !== false) d.close(); }
    };
    if (opts.init) opts.init(f);
    d.showModal(); d.scrollTop = 0;
    var u = f.querySelector('h2'); if (u) { u.id = 'dlgtitel'; u.tabIndex = -1; if (opts.keinFokus) u.focus(); }
    var first = f.querySelector('input:not([type=hidden]),select');
    if (first && !opts.keinFokus) setTimeout(function () { first.focus(); }, 30);
  }
  function bestaetigen(text, ok, okText) {
    dialog('<h2>Sicher?</h2><p>' + esc(text) + '</p>', function () { ok(); }, { ok: okText || 'Ja', keinFokus: true });
  }

  /* ---------- Darstellung ---------- */
  function theme() {
    var t = S.settings.theme, r = document.documentElement;
    if (t === 'hell' || t === 'dunkel') r.setAttribute('data-theme', t); else r.removeAttribute('data-theme');
    if (S.settings.farbe === 'halle') r.setAttribute('data-farbe', 'halle'); else r.removeAttribute('data-farbe');
  }

  /* ---------- Reiter und Seiten ---------- */
  // Seiten liegen über den Reitern. Zurück geht mit dem Knopf und mit der Zurück-Taste des Geräts.
  function oben() { return ui.seiten[ui.seiten.length - 1] || null; }
  function zuTab(t) {
    ui.tab = t; ui.seiten = []; $('#toast').hidden = true; render(); window.scrollTo(0, 0);
  }
  function oeffne(s) {
    s.von = window.scrollY; ui.seiten.push(s); $('#toast').hidden = true;
    history.pushState({ n: ui.seiten.length }, '');
    render(); window.scrollTo(0, 0); titelFokus();
  }
  function ersetzeSeite(s) { s.von = oben() ? oben().von : 0; ui.seiten[Math.max(0, ui.seiten.length - 1)] = s; render(); window.scrollTo(0, 0); titelFokus(); }
  function zurueck() { if (ui.seiten.length) history.back(); }
  function alleZu() { var n = ui.seiten.length; ui.seiten = []; if (n) history.go(-n); }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('popstate', function (e) {
    var n = (e.state && e.state.n) || 0;
    if ($('#dlg').open) $('#dlg').close();
    if (n < ui.seiten.length) { var von = ui.seiten[n].von || 0; ui.seiten.length = n; render(); window.scrollTo(0, von); }
    else if (n > ui.seiten.length) history.replaceState({ n: ui.seiten.length }, '');
  });
  function titelFokus() { var u = $('.view.active h1'); if (u) { u.tabIndex = -1; u.focus({ preventScroll: true }); } }
  function allesNeu() { alleZu(); ui.aid = null; ui.mid = null; ui.undo = []; ui.planer = null; ui.gefallen = 0; }

  /* ---------- Rendern ---------- */
  function istLeer() { return !S.members.length && !S.buchungen.length && !S.abende.length; }
  // Beim Neuzeichnen verschwindet das bediente Element. Sein Nachfolger bekommt den Fokus zurück.
  function fokusMerken() {
    var e = document.activeElement;
    if (!e || !e.closest || !e.closest('main')) return null;
    if (e.id) return '#' + CSS.escape(e.id);
    var d = Array.prototype.filter.call(e.attributes, function (a) { return a.name.indexOf('data-') === 0; });
    return d.length ? d.map(function (a) { return '[' + a.name + '="' + CSS.escape(a.value) + '"]'; }).join('') : null;
  }
  function render() {
    theme();
    var fokus = fokusMerken(), s = oben();
    if (s && s.art === 'person' && !mitglied(s.id)) { alleZu(); s = null; }
    var name = zustand.status === 'unlesbar' || (istLeer() && !s) ? 'start' : s ? 'seite' : ui.tab;
    document.querySelectorAll('.view').forEach(function (v) { var an = v.id === 'view-' + name; v.classList.toggle('active', an); if (!an) v.innerHTML = ''; });
    var v = $('#view-' + name);
    document.body.classList.toggle('ohnetabs', name === 'start' || name === 'seite');
    document.querySelectorAll('.tabs button').forEach(function (b) { var on = b.dataset.tab === ui.tab; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    rHinweis();
    if (name === 'start') { if (zustand.status === 'unlesbar') rUnlesbar(v); else rWillkommen(v); }
    else if (s) ({ person: rPerson, mehr: rMehr, planer: rPlaner, spiel: rSpiel, start: rStart, partie: rPartie, da: rDa })[s.art](v);
    else ({ heute: rHeute, spiele: rSpiele, club: rClub, kasse: rKasse })[ui.tab](v);
    if (fokus) { var e = v.querySelector(fokus); if (e && e !== document.activeElement) e.focus({ preventScroll: true }); }
    wachHalten();
  }
  function rHinweis() {
    var b = $('#hinweis'), t = '';
    if (zustand.status === 'alt' && !dateiGesichert) t = '<p><b>Eure Daten sind da und unverändert.</b> Für die Sicherheitskopie vor der Umstellung auf Kegler 1.0 ist im Browser kein Platz. Speichert den alten Stand als Datei, dann könnt ihr normal weitermachen.</p><button class="btn small" data-act="roh">Als Datei speichern</button>';
    if (zustand.status === 'gesperrt') t = '<p><b>Der Browser speichert gerade nichts.</b> Vielleicht ist es ein privates Fenster. Ihr könnt alles ausprobieren, nach dem Schließen ist es weg.</p>';
    b.innerHTML = t; b.hidden = !t;
  }
  function kopfzeile(titel, rechts, act) {
    return '<div class="kopfzeile"><button class="rund" data-act="' + (act || 'zurueck') + '" aria-label="' + (act ? 'Spiel verlassen' : 'Zurück') + '">' + (act ? ICON.zu : ICON.zurueck) + '</button><h1>' + esc(titel) + '</h1>' + (rechts || '') + '</div>';
  }
  // Offen oder bezahlt: Farbe ist nie das einzige Merkmal.
  function kontostand(offen, nurZahl) {
    return offen > 0 ? '<span class="stand offen">' + ICON.sanduhr + '<span class="num">' + euro(offen) + '</span></span>'
      : '<span class="stand ok">' + ICON.haken + '<span class="num">' + (offen < 0 ? euro(-offen) + (nurZahl ? '' : ' Guthaben') : nurZahl ? euro(0) : 'bezahlt') + '</span></span>';
  }
  function kassenkarten() {
    var g = summe();
    return '<div class="zwei"><div class="card klein"><small>In der Kasse</small><b class="num">' + euro(g.bezahlt) + '</b></div><div class="card klein"><small>Noch offen</small><b>' + kontostand(g.offen, true) + '</b></div></div>';
  }
  function raster(l) {
    return '<ul class="raster">' + l.map(function (a) {
      return '<li><span role="img" aria-label="' + esc(a.name + ': ' + a.text + (a.verdient ? ', verdient' : ', ' + a.stand + ' von ' + a.ziel)) + '">' + G.medaille(a.id, a.farbe, a.verdient) + '</span><b aria-hidden="true">' + esc(a.name) + '</b>' +
        (!a.verdient && a.ziel > 1 ? '<small aria-hidden="true">' + a.stand + ' von ' + a.ziel + '</small>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  /* ---------- Teilen ---------- */
  // Teilen-Menü des Geräts; ohne Teilen-Menü (oder bei Fehler) in die Zwischenablage.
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
    var soll = S.settings.wach && a && !istZu(a) && (oben() ? oben().art === 'partie' : ui.tab === 'heute' || (ui.tab === 'kasse' && ui.kasse === 'heute')) && document.visibilityState === 'visible';
    if (soll && !wachSperre && navigator.wakeLock) {
      wachSperre = 'warte';
      navigator.wakeLock.request('screen').then(function (s) { wachSperre = s; s.addEventListener('release', function () { wachSperre = null; }); }, function () { wachSperre = null; });
    } else if (!soll && wachSperre && wachSperre !== 'warte') { wachSperre.release().catch(function () {}); wachSperre = null; }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') wachHalten(); });

  /* ===== Abend ===== */
  function aktuellerAbend() {
    var a = ui.aid && abend(ui.aid);
    if (!a) { var l = sortAbende(); a = l.filter(function (x) { return !istZu(x); })[0] || l[0]; ui.aid = a ? a.id : null; }
    return a;
  }
  function rAbend(v) {
    var a = aktuellerAbend();
    if (!a) {
      v.innerHTML = kassenkarten() + '<div class="card leer"><b>Noch kein Abend</b>Beginnt den heutigen Abend, dann könnt ihr Strafen antippen.<br><br>' +
        '<button class="btn pri" data-act="abend-neu">Neuer Abend</button></div>';
      return;
    }
    var zu = istZu(a);
    var da = a.anwesend.filter(function (id) { return mitglied(id); });
    if (!ui.mid || da.indexOf(ui.mid) < 0) ui.mid = da[0] || null;
    var inA = function (b) { return b.aid === a.id; };
    var h = kassenkarten() + '<div class="abendkopf"><div class="titel"><span class="sub">' + esc(datumLang(a.datum)) + '</span><b class="' + (zu ? 'muted' : 'akzent') + '">' + (zu ? 'abgeschlossen' : 'läuft · ' + da.length + ' von ' + Math.max(da.length, aktive().length) + ' da') + '</b></div>' +
      '<button class="btn small" data-act="abend-wahl">Abende</button><button class="btn small" data-act="abend-bearb" aria-label="Abend bearbeiten, Anwesenheit">Ändern</button></div>';

    if (zu) {
      var t = new Date(a.zu);
      h += '<div class="card zubanner"><div class="grow"><b>Abgeschlossen</b><small>' + esc(datumLang(heuteVon(t))) + ', ' + pad(t.getHours()) + ':' + pad(t.getMinutes()) + ' Uhr. Änderungen nur nach Rückfrage.</small></div>' +
        '<button class="btn small pri" data-act="abend-neu">Neuer Abend</button></div>';
    }

    h += '<div class="keglerbar" role="radiogroup" aria-label="Kegler wählen">';
    da.forEach(function (id) {
      var s = summe(function (b) { return inA(b) && b.mid === id; });
      h += '<button class="kegler' + (id === ui.mid ? ' on' : '') + '" role="radio" aria-label="' + esc(mname(id)) + ', heute ' + euro(s.soll) + '" aria-checked="' + (id === ui.mid) + '" data-act="kegler-wahl" data-id="' + esc(id) + '"><b>' + esc(mname(id)) + '</b><span class="num">' + euro(s.soll) + '</span></button>';
    });
    h += '<button class="kegler plus" data-act="abend-bearb" aria-label="Anwesenheit ändern"><b>Anwesend</b><span>' + Math.max(0, aktive().length - da.length) + ' nicht da</span></button>';
    h += '</div>';

    if (ui.mid) {
      h += '<div class="strafen' + (zu ? ' zu' : '') + '" aria-label="Strafen für ' + esc(mname(ui.mid)) + '">';
      S.settings.strafen.forEach(function (s) {
        var n = anzahl(ui.mid, s.id, inA);
        h += '<button class="push' + (s.gross ? ' verloren' : '') + '" data-act="strafe" data-id="' + esc(s.id) + '" aria-label="' + esc(s.name) + ' für ' + esc(mname(ui.mid)) + ', bisher ' + n + '">' +
          '<span class="pn">' + esc(s.name) + '</span><span class="pb num">' + euro(s.cent) + '</span><span class="pc num' + (n ? '' : ' null') + '">' + n + '</span></button>';
      });
      h += '</div>';
      var letzte = S.buchungen.filter(function (x) { return x.aid === a.id && (x.art === 'strafe' || x.art === 'spiel'); }).sort(neuste)[0];
      if (!zu) h += '<div class="undobar"><button class="btn undo" data-act="undo"' + (letzte && !zu ? '' : ' disabled') + ' aria-label="Rückgängig' + (letzte ? ': ' + esc(letzte.text) + ', ' + esc(mname(letzte.mid)) : '') + '">' + ICON.undo + '<span><b>Rückgängig</b><small>' + (letzte ? esc(letzte.text) + ' · ' + esc(mname(letzte.mid)) : 'noch nichts gebucht') + '</small></span></button>' +
        '<button class="btn" data-act="spiel">Spielbeitrag</button></div>';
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
      h += '<tr class="tap" data-act="kegler-detail" data-id="' + esc(id) + '"><td>' + esc(mname(id)) + ' <span class="muted">›</span>' + (hz ? '<br><small class="muted">' + hz + ' Holz</small>' : '') + '</td><td class="r num">' + (n ? n + '× · ' : '') + euro(st) + '</td><td class="r num">' + euro(sp) + '</td><td class="r num"><b>' + euro(st + sp) + '</b></td></tr>';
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
      (Object.keys(a.holz).length ? '' : '<p class="hint">Tipp: Ergebnisse (Holz) eintragen, dann schlägt die App den Kegelkönig nach Abendwertung vor.</p>') +
      '<p class="hint">Danach ist der Abend gesperrt. Ändern geht nur nach Rückfrage.</p>';
    dialog(h, function () {
      if (fehlt.length) beitragBuchen(a, fehlt);
      a.zu = Date.now(); speichern(); render();
      setTimeout(function () { textDialog('Abendbericht', berichtText(), S.settings.club + ' – Kegelabend'); }, 80);
    }, { ok: 'Abschließen', keinFokus: true });
  }
  function holzDialog() {
    var a = aktuellerAbend(); if (!a) return;
    wennOffen(a, function () {
      var ids = a.anwesend.filter(mitglied);
      dialog('<h2>Ergebnisse (Holz)</h2><p class="sub">Geworfene Holz je Kegler an diesem Abend. Leer lassen, wenn nicht gewertet.</p>' +
        ids.map(function (id) { return '<label class="field rowfield">' + esc(mname(id)) + ' <input type="number" inputmode="numeric" min="0" max="9999" name="h_' + esc(id) + '" value="' + (a.holz[id] || '') + '"></label>'; }).join(''),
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
    // „Zahlen die anderen“: je Anwesendem außer dem Werfer eine Buchung, gemeinsam zurücknehmbar.
    var wer = s.andere ? a.anwesend.filter(function (id) { return id !== ui.mid && mitglied(id); }) : [ui.mid];
    if (!wer.length) { toast('Sonst ist niemand da'); return; }
    var g = s.andere ? uid() : null, ts = Date.now();
    wer.forEach(function (id) {
      var b = { id: uid(), ts: ts, art: 'strafe', mid: id, aid: a.id, datum: a.datum, key: s.id, text: s.name, cent: s.cent };
      if (g) b.gruppe = g;
      S.buchungen.push(b); ui.undo.push(b.id);
    });
    if (!speichern()) return;
    haptik();
    render();
    var nb = $('.push[data-id="' + CSS.escape(sid) + '"]'); if (nb) { nb.classList.remove('flash'); void nb.offsetWidth; nb.classList.add('flash'); }
    toast(s.name + ' · ' + (s.andere ? wer.length + ' andere zahlen je ' : mname(ui.mid) + ' · ') + euro(s.cent));
  }
  function undoId(id) {
    var b = S.buchungen.find(function (x) { return x.id === id; }); if (!b) return;
    var weg = b.gruppe ? S.buchungen.filter(function (x) { return x.gruppe === b.gruppe; }) : [b];
    S.buchungen = S.buchungen.filter(function (x) { return weg.indexOf(x) < 0; });
    ui.undo = ui.undo.filter(function (x) { return !weg.some(function (y) { return y.id === x; }); });
    if (!speichern()) return;
    render();
    toast('Zurückgenommen: ' + b.text + ' · ' + (weg.length > 1 ? weg.length + ' Kegler' : mname(b.mid)));
  }
  // Jüngste zuerst; bei gleicher Zeit die zuletzt eingetragene
  function neuste(x, y) { return y.ts - x.ts || S.buchungen.indexOf(y) - S.buchungen.indexOf(x); }
  function undoLetzte() {
    var a = aktuellerAbend();
    if (istZu(a)) return;
    for (var i = ui.undo.length - 1; i >= 0; i--) {
      var b = S.buchungen.find(function (x) { return x.id === ui.undo[i]; });
      if (b && a && b.aid === a.id) { undoId(b.id); return; }
    }
    // Nach Neustart: jüngste Strafe/Geldspiel dieses Abends zurücknehmen
    var l = S.buchungen.filter(function (x) { return a && x.aid === a.id && (x.art === 'strafe' || x.art === 'spiel'); }).sort(neuste);
    if (l[0]) undoId(l[0].id);
  }

  function abendDialog(a) {
    var neu = !a;
    var anw = a ? a.anwesend.slice() : aktive().map(function (m) { return m.id; });
    var chips = function () { return aktive().concat(a ? a.anwesend.map(mitglied).filter(function (m) { return m && m.aktiv === false; }) : []).map(function (m) { return '<button type="button" class="chip' + (anw.indexOf(m.id) >= 0 ? ' on' : '') + '" data-mid="' + esc(m.id) + '">' + esc(m.name) + '</button>'; }).join(''); };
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
        if (neu) { a = { id: uid(), datum: d, anwesend: anw, holz: {}, zu: null, angelegt: Date.now() }; S.abende.push(a); ui.aid = a.id; }
        else {
          var raus = a.anwesend.filter(function (id) { return anw.indexOf(id) < 0; });
          var mitBuchung = raus.filter(function (id) { return S.buchungen.some(function (b) { return b.aid === a.id && b.mid === id && b.art !== 'beitrag'; }); });
          if (mitBuchung.length) { toast(mitBuchung.map(mname).join(', ') + ' hat an diesem Abend schon Buchungen – erst die Buchungen löschen'); return false; }
          // Beitrag pro Abend gilt nur für Anwesende
          var weg = S.buchungen.filter(function (b) { return b.aid === a.id && b.art === 'beitrag' && raus.indexOf(b.mid) >= 0; }).length;
          if (weg) S.buchungen = S.buchungen.filter(function (b) { return !(b.aid === a.id && b.art === 'beitrag' && raus.indexOf(b.mid) >= 0); });
          raus.forEach(function (id) { delete a.holz[id]; });
          if (a.entschuldigt) a.entschuldigt = a.entschuldigt.filter(function (id) { return anw.indexOf(id) < 0; });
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
            bestaetigen('Den Abend vom ' + datumLang(a.datum) + ' mit ' + mz(n, 'Buchung', 'Buchungen') + ' löschen? Das lässt sich nicht rückgängig machen (vorher eine Sicherung speichern).', function () {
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
      h += '<li><button type="button" class="linkbtn grow" style="text-align:left" data-aid="' + esc(a.id) + '">' + esc(datumLang(a.datum)) + (a.id === ui.aid ? ' ✓' : '') + '<small class="muted">' + a.anwesend.length + ' Kegler · ' + (istZu(a) ? 'abgeschlossen' : 'läuft') + '</small></button><span class="num">' + euro(s.soll) + '</span></li>';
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
    var html = '<h2>Spielbeitrag</h2>' +
      '<div class="field">Spiel</div><div class="chips" id="spielchips">' + S.settings.spiele.map(function (s) { return '<button type="button" class="chip' + (s.name === spiel ? ' on' : '') + '" data-s="' + esc(s.name) + '">' + esc(s.name) + '</button>'; }).join('') +
      '<button type="button" class="chip" data-s="__neu">+ Neues Spiel</button></div>' +
      '<label class="field" id="neuspielwrap" hidden>Name des Spiels <input type="text" name="neuspiel" maxlength="40" placeholder="z. B. Hausnummer"></label>' +
      '<label class="field">Betrag je Zahler (€) <input type="text" inputmode="decimal" name="betrag" required placeholder="z. B. 1,50" autocomplete="off"></label>' +
      '<div class="betrag">' + [50, 100, 150, 200, 500].map(function (c) { return '<button type="button" class="btn small" data-c="' + c + '">' + centText(c).replace(',00', '') + ' €</button>'; }).join('') + '</div>' +
      '<div class="field">Wer zahlt? <span class="muted" style="font-weight:400">(mehrere möglich)</span></div><div class="chips" id="zahlerchips">' +
      a.anwesend.filter(mitglied).map(function (id) { return '<button type="button" class="chip' + (sel.indexOf(id) >= 0 ? ' on' : '') + '" data-mid="' + esc(id) + '">' + esc(mname(id)) + '</button>'; }).join('') +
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
        '<button type="button" class="btn small warn" data-del="' + esc(b.id) + '" aria-label="Buchung löschen">✕</button></li>';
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
  function rPerson(v) {
    var mid = oben().id, m = mitglied(mid);
    var s = summe(function (b) { return b.mid === mid; });
    var h = kopfzeile(m.name) + (m.gast || m.aktiv === false ? '<p class="sub">' + [m.gast ? 'Gast' : '', m.aktiv === false ? 'inaktiv' : ''].filter(Boolean).join(', ') + '</p>' : '');
    var meine = []; S.berichte.forEach(function (b) { b.werte.forEach(function (w) { if (w.mid === mid) meine.push(w); }); });
    var su = function (k) { return meine.reduce(function (x, w) { return x + w[k]; }, 0); };
    h += '<div class="card"><h2>Abzeichen</h2>' + raster(Sp.abzeichenPerson(mid, S.berichte, S.abende)) + '</div>';
    h += '<div class="card"><h2>Bilanz</h2><ul class="list">' + [['Abende in Folge', Sp.serie(mid, S.abende)], ['Gespielte Spiele', meine.length], ['Gewonnen', meine.filter(function (w) { return w.platz === 1; }).length],
      ['Alle Neune', su('alleNeune')], ['Kränze', su('kraenze')], ['Pudel', su('pudel')]].map(function (x) { return '<li><span class="grow">' + x[0] + '</span><b class="num">' + x[1] + '</b></li>'; }).join('') + '</ul></div>';
    h += '<h2 class="gruppe">Konto</h2><div class="kpis"><div class="kpi"><small>' + (s.offen < 0 ? 'Guthaben' : 'Offen') + '</small><b>' + kontostand(s.offen, true) + '</b></div>' +
      '<div class="kpi"><small>Fällig</small><b class="num">' + euro(s.soll) + '</b></div><div class="kpi"><small>Bezahlt</small><b class="num">' + euro(s.bezahlt) + '</b></div></div>';
    h += '<div class="aktionen"><button class="btn pri" data-act="zahlung" data-id="' + esc(mid) + '">+ Zahlung</button><button class="btn" data-act="kontoauszug" data-id="' + esc(mid) + '">Kontoauszug teilen</button></div>';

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
        '<button type="button" class="btn small warn" data-act="buchung-weg" data-id="' + esc(b.id) + '" aria-label="Buchung löschen">✕</button></li>';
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
  function rKonten(v) {
    var g = summe();
    var h = kassenkarten();
    // Je Kegler
    var kz = '<div class="card"><h2>Konten <button class="btn small" data-act="kassenstand">Teilen</button></h2><ul class="list konten">';
    S.members.forEach(function (m) {
      var s = summe(function (b) { return b.mid === m.id; });
      if (m.aktiv === false && !s.soll && !s.bezahlt) return;
      kz += '<li><button class="zeile grow" data-act="person" data-id="' + esc(m.id) + '"><span class="grow"><b>' + esc(m.name) + '</b>' + (m.aktiv === false ? ' <span class="badge">inaktiv</span>' : '') + '<small class="num">fällig ' + euro(s.soll) + ' · bezahlt ' + euro(s.bezahlt) + '</small></span>' + kontostand(s.offen) + '</button>' +
        '<button class="btn small nw" data-act="zahlung" data-id="' + esc(m.id) + '" aria-label="Zahlung von ' + esc(m.name) + ' erfassen">+ €</button></li>';
    });
    h += kz + '<li class="sum"><span class="grow"><b>Gesamt</b><small class="num">fällig ' + euro(g.soll) + ' · bezahlt ' + euro(g.bezahlt) + '</small></span>' + kontostand(g.offen) + '</li></ul><p class="hint">Name antippen öffnet die persönliche Seite, „+ €“ erfasst eine Zahlung. Die App wickelt keine Zahlungen ab.</p></div>';

    // Beiträge
    var mon = ui.kasseMonat;
    h += '<div class="card"><h2>Beitrag</h2><p class="sub">' + euro(S.settings.beitrag) + ' je Kegler ' + (S.settings.periode === 'monat' ? 'und Monat' : 'und Abend (wird im Abend gebucht)') + ' · einstellbar im Club unter Einstellungen</p>';
    if (S.settings.periode === 'monat') {
      var schon = S.buchungen.filter(function (b) { return b.art === 'beitrag' && b.key === mon; }).map(function (b) { return b.mid; });
      var fehlt = aktive().filter(function (m) { return !m.gast && schon.indexOf(m.id) < 0; });
      h += '<div class="row" style="margin-top:10px"><input type="month" id="kmonat" aria-label="Monat für den Beitrag" value="' + mon + '" style="flex:1"><button class="btn pri" data-act="beitrag-monat"' + (fehlt.length ? '' : ' disabled') + '>' +
        (fehlt.length ? 'Für ' + fehlt.length + ' buchen' : 'Gebucht ✓') + '</button></div>';
    }
    h += '</div>';

    // Monat
    h += '<div class="card"><h2>Monatsübersicht</h2><input type="month" id="kmonat2" aria-label="Monat der Übersicht" value="' + mon + '">';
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
    var fehlt = aktive().filter(function (m) { return !m.gast && schon.indexOf(m.id) < 0; });
    if (!fehlt.length) return;
    bestaetigen('Beitrag ' + euro(S.settings.beitrag) + ' für ' + monatName(mon) + ' bei ' + mz(fehlt.length, 'Kegler', 'Keglern') + ' buchen (' + euro(S.settings.beitrag * fehlt.length) + ')?', function () {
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
      h += '<li class="tap" data-act="person" data-id="' + esc(x.id) + '"><span class="platz">' + platz + '</span><span class="grow"><b>' + esc(mname(x.id)) + '</b>' + (x.extra ? '<small>' + esc(x.extra) + '</small>' : '') +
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
  function rStat(v) {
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
      S.members.filter(function (m) { return !m.gast || m.id === cur; }).map(function (m) { return '<option value="' + esc(m.id) + '"' + (m.id === (cur || (vs && vs.mid)) ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('') + '</select></label>', function (f) {
        if (f.mid.value) S.koenige[mon] = f.mid.value; else delete S.koenige[mon];
        speichern(); render();
        if (f.mid.value) toast(mname(f.mid.value) + ' ist Kegelkönig ' + monatName(mon));
      });
  }

  /* ===== Einstellungen ===== */
  function rMehr(v) {
    var st = S.settings;
    var h = kopfzeile('Einstellungen') + '<div class="card"><h2>Kegler <button class="btn small pri" data-act="kegler-neu">+ Kegler</button></h2>';
    if (!S.members.length) h += '<p class="muted">Noch keine Kegler.</p>';
    h += '<ul class="list">';
    S.members.forEach(function (m) {
      h += '<li><span class="grow">' + esc(m.name) + (m.gast ? ' <span class="badge">Gast</span>' : '') + (m.aktiv === false ? ' <span class="badge">inaktiv</span>' : '') + '</span><button class="btn small" data-act="kegler-bearb" data-id="' + esc(m.id) + '">Bearbeiten</button></li>';
    });
    h += '</ul></div>';

    h += '<div class="card"><h2>Strafenkatalog <button class="btn small" data-act="strafe-neu">+ Strafe</button></h2><ul class="list">';
    st.strafen.forEach(function (s, i) {
      h += '<li><span class="grow">' + esc(s.name) + '<small class="num">' + euro(s.cent) + (s.andere ? ' · zahlen die anderen' : '') + '</small></span>' +
        '<button class="btn small" data-act="strafe-hoch" data-i="' + i + '" aria-label="nach oben"' + (i ? '' : ' disabled') + '>↑</button><button class="btn small" data-act="strafe-bearb" data-i="' + i + '">Bearbeiten</button></li>';
    });
    h += '</ul><p class="hint">Neue Beträge gelten für neue Buchungen; bereits gebuchte Strafen behalten ihren Betrag.</p></div>';

    h += '<div class="card"><h2>Spielbeiträge <button class="btn small" data-act="spiel-neu">+ Spiel</button></h2><ul class="list">';
    st.spiele.forEach(function (s, i) { h += '<li><span class="grow">' + esc(s.name) + '</span><button class="btn small warn" data-act="spiel-weg" data-i="' + i + '">Entfernen</button></li>'; });
    h += '</ul><p class="hint">Diese Namen stehen in der Kasse unter „Spielbeitrag“. Den Betrag gebt ihr jedes Mal ein.</p></div>';

    h += '<div class="card"><h2>Club und Beitrag</h2>' +
      '<label class="field">Clubname <input type="text" id="set-club" maxlength="40" value="' + esc(st.club) + '"></label>' +
      '<label class="field">Grundbeitrag je Kegler (€) <input type="text" inputmode="decimal" id="set-beitrag" value="' + centText(st.beitrag) + '"></label>' +
      '<div class="field">Beitrag gilt</div><div class="seg">' + [['monat', 'pro Monat'], ['abend', 'pro Abend']].map(function (x) { return '<button data-act="periode" data-p="' + x[0] + '" class="' + (st.periode === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="field">Bildschirm während eines laufenden Abends</div><div class="seg">' + [[true, 'bleibt an'], [false, 'normal']].map(function (x) { return '<button data-act="' + (st.wach === x[0] ? '' : 'wach') + '" class="' + (st.wach === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="field">Farbe</div><div class="seg">' + [['kugel', 'Kugelrot'], ['halle', 'Bahngrün']].map(function (x) { return '<button data-act="farbe" data-f="' + x[0] + '" class="' + (st.farbe === x[0] ? 'on' : '') + '" aria-pressed="' + (st.farbe === x[0]) + '"><i class="tupfer ' + x[0] + '"></i>' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="field">Darstellung</div><div class="seg">' + [['auto', 'Automatisch'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(function (x) { return '<button data-act="theme" data-t="' + x[0] + '" class="' + (st.theme === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div>';

    var tage = S.backupTs ? Math.floor((Date.now() - S.backupTs) / 864e5) : null;
    var mahnen = S.buchungen.length && !S.demo && (tage == null || tage >= 14);
    h += '<div class="card"><h2>Daten</h2><p class="sub">Kegler speichert alle Daten auf diesem Gerät.</p>' +
      (mahnen ? '<p class="mahnung">' + (tage == null ? 'Noch keine Sicherung gespeichert.' : 'Letzte Sicherung vor ' + tage + ' Tagen.') + ' Bitte sichern oder an den zweiten Kassenwart senden.</p>' : (S.backupTs ? '<p class="hint">Letzte Sicherung: ' + esc(new Date(S.backupTs).toLocaleDateString('de-DE')) + '</p>' : '')) +
      '<button class="btn pri block" style="margin-top:10px" data-act="backup-teilen">Sicherung senden (z. B. an den zweiten Kassenwart)</button>' +
      '<div class="aktionen" style="margin-top:8px">' +
      '<button class="btn" data-act="json">Sicherung speichern</button><button class="btn" data-act="csv">Kassenbuch (CSV)</button>' +
      '<button class="btn" data-act="import">Sicherung oder CSV einlesen</button>' + (S.demo ? '<button class="btn" data-act="demo-weg">Beispieldaten löschen</button>' : '<button class="btn" data-act="demo">Beispielclub</button>') + '</div>' +
      '<p class="hint">Die Sicherung enthält Kegler, Abende, Buchungen, Titel, Chronik und eigene Spiele. Der zweite Kassenwart liest sie unter „Sicherung oder CSV einlesen“ ein und wählt „Zusammenführen“ (Buchungen beider Geräte bleiben erhalten) oder „Ersetzen“.</p>' +
      (hatKopie() ? '<button class="btn block" style="margin-top:10px" data-act="kopie-datei">Stand vor Kegler 1.0 als Datei speichern</button>' : '') +
      '<button class="btn warn block" style="margin-top:10px" data-act="reset">Alle Daten löschen …</button>' +
      '<p class="hint">' + S.members.length + ' Kegler · ' + S.abende.length + (S.abende.length === 1 ? ' Abend · ' : ' Abende · ') + S.buchungen.length + (S.buchungen.length === 1 ? ' Buchung' : ' Buchungen') + '</p></div>';
    var standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (!standalone) {
      var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      h += '<div class="card"><h2>Als App installieren</h2>' + (installEvt ? '<button class="btn pri block" data-act="installieren">Kegler installieren</button>' :
        '<p class="sub">' + (ios ? 'In Safari unten auf Teilen tippen, dann „Zum Home-Bildschirm“.' : 'Im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.') + ' Danach startet Kegler wie eine App und läuft auch ohne Netz.</p>') + '</div>';
    }
    h += '<p class="hint" style="text-align:center">Kegler 1.0</p>';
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
      (neu ? '<p class="hint">Mehrere auf einmal: Namen mit Komma trennen.</p>' : '<label class="row haken"><input type="checkbox" name="aktiv"' + (m.aktiv === false ? '' : ' checked') + '> aktiv (erscheint am Abend und bei Beiträgen)</label>') +
      '<label class="row haken"><input type="checkbox" name="gast"' + (m && m.gast ? ' checked' : '') + '> Gast (kein Monatsbeitrag, kein Königstitel)</label>',
      function (f) {
        var n = f.name.value.trim(); if (!n) return false;
        if (neu) {
          n.split(',').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) {
            neuerKegler(x, f.gast.checked);
          });
        } else { m.name = n; m.aktiv = f.aktiv.checked; if (f.gast.checked) m.gast = true; else delete m.gast; }
        speichern(); render();
      });
  }
  function neuerKegler(name, gast) {
    var m = { id: uid(), name: name, aktiv: true, angelegt: Date.now() }; if (gast) m.gast = true;
    S.members.push(m);
    var a = offenerAbend(); if (a) a.anwesend.push(m.id);   // am offenen Abend gleich dabei
    return m;
  }
  function strafeDialog(i) {
    var s = i == null ? null : S.settings.strafen[i];
    dialog('<h2>' + (s ? 'Strafe bearbeiten' : 'Neue Strafe') + '</h2><label class="field">Name <input type="text" name="name" required maxlength="30" value="' + esc(s ? s.name : '') + '"></label>' +
      '<label class="field">Betrag (€) <input type="text" inputmode="decimal" name="betrag" required value="' + (s ? centText(s.cent) : '0,20') + '"></label>' +
      '<label class="row haken"><input type="checkbox" name="gross"' + (s && s.gross ? ' checked' : '') + '> breiter Knopf (über die ganze Zeile)</label>' +
      '<label class="row haken"><input type="checkbox" name="andere"' + (s && s.andere ? ' checked' : '') + '> zahlen die anderen (jeder andere Anwesende zahlt den Betrag)</label>' +
      (s ? '<button type="button" class="btn warn small" id="strafeweg">Aus dem Katalog nehmen</button>' : ''),
      function (f) {
        var c = centAus(f.betrag.value), n = f.name.value.trim();
        if (!n || !(c >= 0)) { toast('Name und gültigen Betrag eingeben'); return false; }
        if (!s) { s = { id: 's' + uid() }; S.settings.strafen.push(s); }
        s.name = n; s.cent = c; s.gross = f.gross.checked;
        if (f.andere.checked) s.andere = true; else delete s.andere;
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
            if (!beiseite('.vorImport')) return;
            var u = S.umgestellt; S = d; S.umgestellt = u || Date.now();
            if (!speichern()) return;
            zustand.status = 'ok'; allesNeu(); render(); toast('Sicherung übernommen');
          };
          if (!S.members.length && !S.buchungen.length) { ersetzen(); return; }
          dialog('<h2>Sicherung einlesen</h2><p>' + esc(d.settings.club || 'Kegler') + ': ' + d.members.length + ' Kegler, ' + mz((d.abende || []).length, 'Abend', 'Abende') + ', ' + mz(d.buchungen.length, 'Buchung', 'Buchungen') + '.</p>' +
            '<p><b>Zusammenführen:</b> Buchungen, Kegler und Abende aus der Sicherung kommen dazu, was hier schon ist, bleibt. Gut für zwei Kassenwarte.</p>' +
            '<p><b>Ersetzen:</b> Die Daten auf diesem Gerät werden durch die Sicherung ersetzt.</p>' +
            '<button type="button" class="btn warn block" id="ersetzen">Ersetzen</button>', function () {
              if (!beiseite('.vorImport')) return;
              var msg = zusammenfuehren(d); render(); toast(msg);
            }, { ok: 'Zusammenführen', keinFokus: true, init: function (f) { f.querySelector('#ersetzen').onclick = function () { $('#dlg').close(); ersetzen(); }; } });
        } else if (zustand.status === 'unlesbar') toast('Hier bitte eine Kegler-Sicherung (JSON) wählen'); else { var msg = importCSV(t); render(); toast(msg); }
      } catch (e) { toast((e instanceof SyntaxError ? 'Die Datei lässt sich nicht lesen' : e.message) + '. Nichts wurde verändert.'); }
    };
    r.readAsText(file, 'utf-8');
  }

  function backupName() { return 'kegler-sicherung-' + stempel() + '.json'; }
  // Sicherung über das Teilen-Menü senden (Datei), sonst als Download speichern.
  function backupTeilen() {
    S.backupTs = Date.now(); speichern();
    var inhalt = K.exportJSON(S), name = backupName();
    var file = null;
    try { file = new File([inhalt], name, { type: 'application/json' }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: S.settings.club + ' – Sicherung', text: 'Kegler-Sicherung vom ' + stand() + '. In Kegler unter Club, Einstellungen, „Sicherung oder CSV einlesen“ öffnen.' })
        .then(function () { toast('Sicherung gesendet'); }, function (e) { if (!e || e.name !== 'AbortError') { datei(name, inhalt, 'application/json'); toast('Teilen nicht möglich, Sicherung als Datei gespeichert'); } });
    } else {
      datei(name, inhalt, 'application/json');
      toast('Sicherung gespeichert. Datei per Mail oder Messenger senden');
    }
    render();
  }
  /* ---------- Beiseitelegen, Beispielclub ---------- */
  // Vor jedem Ersetzen kommt der bisherige Stand unter einen eigenen Namen. Geht das nicht, wird nicht ersetzt.
  function beiseite(name) {
    if (zustand.status === 'gesperrt') return true;
    try {
      if (zustand.status === 'unlesbar') {
        if (!dateiGesichert) Sr.kopieAblegen(localStorage, zustand.roh);
        zustand.status = 'ok'; letzter = null;
      } else if (!istLeer()) {
        var da = localStorage.getItem(KEY + name);
        if (da && name === '.vorBeispiel') Sr.kopieAblegen(localStorage, da);
        localStorage.setItem(KEY + name, JSON.stringify(S));
      }
      return true;
    } catch (e) {
      setTimeout(function () { dialog('<h2>Nicht genug Speicher</h2><p>Euer bisheriger Stand ließ sich nicht beiseitelegen. Darum wurde nichts verändert. Macht auf dem Gerät etwas Speicher frei oder speichert den Stand als Datei.</p>', null, { abbrechen: 'OK', keinFokus: true }); }, 90);
      return false;
    }
  }
  function hatKopie() { try { return localStorage.getItem(Sr.KOPIE) != null; } catch (e) { return false; } }
  function demo() {
    var go = function () {
      if (!beiseite('.vorBeispiel')) return;
      var alt = S;
      S = K.importJSON(JSON.stringify(D.beispielclub)); S.umgestellt = Date.now(); S.demo = true;
      S.settings.theme = alt.settings.theme; S.settings.farbe = alt.settings.farbe;
      // Alte Probeabende schließen, heute einen frischen beginnen.
      S.abende.forEach(function (a) { if (!istZu(a)) a.zu = a.angelegt; });
      S.berichte = Sp.beispielBerichte(S.members, S.abende, D.spiele);
      S.abende.push({ id: uid(), datum: heute(), anwesend: S.members.map(function (m) { return m.id; }), holz: {}, zu: null, angelegt: Date.now() });
      if (!speichern()) return;
      allesNeu(); ui.tab = 'heute'; ui.statMonat = ui.kasseMonat = heute().slice(0, 7); render(); window.scrollTo(0, 0);
    };
    if (!istLeer()) bestaetigen('Beispielclub laden? Eure Daten werden beiseitegelegt und kommen mit „Beispieldaten löschen“ zurück.', go, 'Laden'); else go();
  }
  function demoWeg() {
    var vorher = null; try { vorher = localStorage.getItem(KEY + '.vorBeispiel'); } catch (e) {}
    bestaetigen('Beispieldaten löschen?' + (vorher ? ' Eure vorherigen Daten kommen zurück.' : ' Danach fangt ihr mit einem leeren Club an.'), function () {
      var alt = S;
      try { S = vorher ? Sr.zurueckholen(localStorage, vorher) : Sr.neu(); } catch (e) { S = alt; toast('Eure Daten ließen sich nicht zurückholen. Nichts wurde verändert.'); return; }
      delete S.demo;
      if (!speichern()) return;
      if (vorher) localStorage.removeItem(KEY + '.vorBeispiel');
      allesNeu(); ui.tab = 'heute'; render(); window.scrollTo(0, 0); toast('Beispieldaten gelöscht');
    }, 'Löschen');
  }

  /* ===== Start ===== */
  function rWillkommen(v) {
    v.innerHTML = '<div class="card bild"><div class="halle">' + G.bahnblick(Sp.KRANZ, 'bahn') + '</div><div class="innen"><h1>Willkommen auf der Bahn</h1>' +
      '<p class="sub">Spiele aussuchen, Wurf für Wurf spielen, den König küren. Die Clubkasse läuft nebenher. Kegler speichert alles auf diesem Gerät.</p>' +
      '<button class="btn pri block gross" data-act="demo">Beispielclub ausprobieren</button></div></div>' +
      '<form class="card" id="clubform"><h2>Eigener Club</h2><label class="field">Clubname <input type="text" name="club" maxlength="40" autocomplete="off" value="' + esc(S.settings.club === 'Kegler' ? '' : S.settings.club) + '"></label>' +
      '<label class="field">Kegler, mit Komma getrennt <input type="text" name="namen" required autocomplete="off" placeholder="Anna, Bernd, Clara"></label><button class="btn block" type="submit">Club anlegen</button></form>' +
      '<div class="card"><button class="btn block" data-act="import">Sicherung übernehmen</button><p class="hint">Eine Sicherung aus Kegler im Browser, von diesem oder einem anderen Gerät. Sicherungen der iPhone-App lassen sich hier nicht einlesen.</p></div>';
    $('#clubform').onsubmit = function (e) {
      e.preventDefault();
      var n = e.target.namen.value.split(',').map(function (x) { return x.trim().slice(0, 30); }).filter(Boolean);
      if (!n.length) { toast('Mindestens einen Namen eintragen'); return; }
      S.settings.club = e.target.club.value.trim() || 'Kegelclub';
      n.forEach(function (x) { neuerKegler(x); });
      neuerAbend();
      if (!speichern()) return;
      ui.tab = 'heute'; render(); window.scrollTo(0, 0);
    };
  }
  function rUnlesbar(v) {
    v.innerHTML = '<div class="card"><h1>Eure Daten lassen sich gerade nicht lesen</h1><p>Es wurde nichts gelöscht und nichts verändert. Speichert die Rohdaten als Datei und hebt sie gut auf.</p>' +
      '<button class="btn pri block" data-act="roh">Rohdaten als Datei speichern</button>' +
      '<button class="btn block" data-act="import">Sicherung übernehmen</button><button class="btn block" data-act="neu-anfangen">Neu anfangen</button>' +
      '<p class="hint">Auch beim Neuanfang bleibt eine Kopie der Rohdaten im Browser liegen.</p></div>';
  }

  /* ===== Gemeinsames ===== */
  var ART = { gruppe: 'Gruppe', einzel: 'Einzel', koenig: 'König', klassiker: 'Klassiker' };
  function katalog() { return D.spiele.concat(S.eigeneSpiele); }
  function spiel(id) { return katalog().find(function (s) { return s.id === id; }); }
  function offenerAbend() {
    var a = ui.aid && abend(ui.aid);
    return a && !istZu(a) ? a : sortAbende().filter(function (x) { return !istZu(x); })[0] || null;
  }
  function anwesende() {
    var a = offenerAbend();
    return a ? S.members.filter(function (m) { return a.anwesend.indexOf(m.id) >= 0; }) : aktive();
  }
  function neuerAbend() {
    var a = { id: uid(), datum: heute(), anwesend: aktive().map(function (m) { return m.id; }), holz: {}, zu: null, angelegt: Date.now() };
    S.abende.push(a); ui.aid = a.id; ui.mid = null; return a;
  }
  var uhr = function (ts) { return new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };
  function stepper(name, text, minus, plus) {
    return '<div class="stepper"><span class="grow">' + esc(text) + '</span><button class="rund" data-act="plus" data-f="' + name + '" data-d="-1" aria-label="' + esc(text) + ', weniger"' + (minus ? '' : ' disabled') + '>' + ICON.minus + '</button><button class="rund" data-act="plus" data-f="' + name + '" data-d="1" aria-label="' + esc(text) + ', mehr"' + (plus ? '' : ' disabled') + '>' + ICON.plus + '</button></div>';
  }
  function schalter(act, name, text, an) { return '<button class="zeile schalter" role="switch" aria-checked="' + !!an + '" data-act="' + act + '" data-id="' + esc(name) + '"><span class="grow">' + esc(text) + '</span><i></i></button>'; }
  function regelnHtml(s) {
    return '<ol class="regeln">' + s.regeln.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol><h3>Wertung</h3><p>' + esc(s.wertung) + '</p>' +
      (s.varianten.length ? '<h3>Andere spielen es so</h3>' + s.varianten.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') : '') + '<h3>Ihr braucht</h3><p>' + esc(s.material || 'Kugeln und Kegel') + '</p>';
  }

  /* ===== Heute ===== */
  function laufend() {
    var p = S.partie, s = p && spiel(p.spielID);
    if (!s || !Array.isArray(p.eingaben) || !Array.isArray(p.spieler)) return null;
    try { return { p: p, s: s, l: Sp.lage(p) }; } catch (e) { return null; }
  }
  function planLage() {
    var p = S.plan;
    if (!p || !p.plan || !Array.isArray(p.plan.punkte)) return null;
    if (!Array.isArray(p.erledigt)) p.erledigt = [];
    return { p: p, punkte: p.plan.punkte, naechster: p.plan.punkte.filter(function (x) { return p.erledigt.indexOf(x.id) < 0; })[0] || null, ende: p.beginn + Sp.planMinuten(p.plan) * 60000 };
  }
  function rHeute(v) {
    var x = laufend(), pl = planLage(), std = new Date().getHours(), letzt = x && x.l.protokoll[x.l.protokoll.length - 1];
    var h = '<div class="kopfbild">' + G.bahnblick(letzt && letzt.wurf.bild !== null ? letzt.wurf.bild : Sp.KRANZ, 'bahn') + '<div class="kopftext"><span>' + esc(S.settings.club) + '</span><h1>' + (std >= 5 && std < 11 ? 'Guten Morgen' : std >= 11 && std < 17 ? 'Guten Tag' : 'Guten Abend') + '</h1></div></div>';
    if (x) h += '<div class="card"><b class="akzent">Läuft gerade</b><h2>' + esc(x.s.name) + '</h2><p class="sub">' + (x.l.amZug === null ? 'Fertig gespielt, jetzt wird geehrt' : Sp.rundentext(x.l) + ' · ' + esc(x.p.spieler[x.l.amZug].name) + ' ist dran') + '</p><button class="btn pri block gross" data-act="weiter">Weiterspielen</button></div>';
    if (pl) {
      var ns = pl.naechster && pl.naechster.spielID && spiel(pl.naechster.spielID);
      h += '<div class="card"><h2>Euer Plan <button class="btn small" data-act="plan-menue">Ändern</button></h2><p class="sub">bis ' + uhr(pl.ende) + ' Uhr</p>';
      if (!x && pl.naechster) h += ns ? '<button class="btn pri block gross" data-act="spiel-start" data-id="' + esc(ns.id) + '">' + esc(ns.name) + ' starten</button>' : '<button class="btn pri block gross" data-act="haken" data-i="' + pl.naechster.id + '">' + esc(pl.naechster.titel) + ' erledigt</button>';
      h += '<ul class="list plan">' + pl.punkte.map(function (p) {
        var f = pl.p.erledigt.indexOf(p.id) >= 0;
        return '<li class="' + (f ? 'fertig' : pl.naechster === p ? 'dran' : '') + '"><button class="hakenkreis" data-act="haken" data-i="' + p.id + '" aria-label="' + esc(p.titel) + (f ? ' wieder öffnen' : ' abhaken') + '" aria-pressed="' + f + '"><i>' + (f ? ICON.haken : '') + '</i></button><span class="grow"><b>' + esc(p.titel) + '</b><small class="num">' + uhr(pl.p.beginn + p.beginn * 60000) + ' · ' + p.minuten + ' min</small></span></li>';
      }).join('') + '</ul></div>';
    } else h += '<div class="card"><h2>Was spielt ihr heute?</h2><p class="sub">Sagt, wie lange ihr Zeit habt. Die App stellt die passenden Spiele zusammen.</p><button class="btn pri block gross" data-act="planer">Abend planen</button><button class="btn block" data-act="zu-spiele">Einfach ein Spiel aussuchen</button></div>';
    var da = anwesende(), a = offenerAbend();
    h += '<button class="card zeile" data-act="da"><span class="grow"><b>' + da.length + ' Kegler da</b><small>' + (a && a.datum !== heute() ? 'Abend vom ' + esc(datumLang(a.datum)) + '. ' : '') + esc(da.map(function (m) { return m.name; }).join(', ')) + '</small></span>' + ICON.weiter + '</button>';
    if (S.demo) h += '<div class="demoband"><span>Das ist der Beispielclub.</span><button class="btn small" data-act="demo-weg">Beispieldaten löschen</button></div>';
    v.innerHTML = h;
  }
  function planHaken(id) {
    var p = S.plan, i = p.erledigt.indexOf(id);
    if (i >= 0) p.erledigt.splice(i, 1); else p.erledigt.push(id);
  }
  function planMenue() {
    dialog('<h2>Plan ändern</h2><button type="button" class="btn block" id="planneu">Neu planen</button><button type="button" class="btn warn block" id="planweg">' + ICON.weg + 'Plan verwerfen</button><p class="hint">Gespielte Spiele bleiben in der Clubchronik.</p>', null, {
      abbrechen: 'Abbrechen', keinFokus: true, init: function (f) {
        f.querySelector('#planneu').onclick = function () { $('#dlg').close(); planerAuf(); };
        f.querySelector('#planweg').onclick = function () { $('#dlg').close(); bestaetigen('Plan verwerfen? Gespielte Spiele bleiben in der Clubchronik.', function () { delete S.plan; speichern(); render(); }, 'Plan verwerfen'); };
      }
    });
  }

  /* Wer ist da? */
  function rDa(v) {
    var a = offenerAbend(), h = kopfzeile('Wer ist da?');
    if (!a) h += '<div class="card"><p>Es läuft gerade kein Abend.</p><button class="btn pri block" data-act="abend-beginnen">Neuen Abend beginnen</button></div>';
    else {
      h += '<p class="sub">Abend vom ' + esc(datumLang(a.datum)) + '</p><div class="card">' + S.members.filter(function (m) { return m.aktiv !== false || a.anwesend.indexOf(m.id) >= 0; }).map(function (m) {
        var st = a.anwesend.indexOf(m.id) >= 0 ? 'da' : (a.entschuldigt || []).indexOf(m.id) >= 0 ? 'entschuldigt' : 'fehlt';
        return '<div class="dazeile" role="group" aria-label="' + esc(m.name) + '"><b>' + esc(m.name) + (m.gast ? ' <span class="badge">Gast</span>' : '') + '</b><div class="seg">' + ['da', 'entschuldigt', 'fehlt'].map(function (x) {
          return '<button data-act="status" data-id="' + esc(m.id) + '" data-z="' + x + '" class="' + (st === x ? 'on' : '') + '" aria-pressed="' + (st === x) + '">' + x + '</button>'; }).join('') + '</div></div>';
      }).join('') + '</div><form class="card" id="gastform"><h2>Gast dazu</h2><div class="row nebeneinander"><input type="text" name="gast" required maxlength="30" autocomplete="off" aria-label="Name des Gasts" placeholder="Name"><button class="btn" type="submit">Hinzufügen</button></div></form>';
    }
    v.innerHTML = h;
    var f = $('#gastform');
    if (f) f.onsubmit = function (e) { e.preventDefault(); var n = f.gast.value.trim(); if (!n) return; neuerKegler(n, true); if (speichern()) { render(); toast(n + ' ist dabei'); } };
  }
  function setzeStatus(mid, st) {
    var a = offenerAbend(); if (!a) return;
    if (st !== 'da' && a.anwesend.indexOf(mid) >= 0) {
      if (S.buchungen.some(function (b) { return b.aid === a.id && b.mid === mid && b.art !== 'beitrag'; })) { toast(mname(mid) + ' hat an diesem Abend schon Buchungen. Nehmt sie zuerst zurück.'); return; }
      S.buchungen = S.buchungen.filter(function (b) { return !(b.aid === a.id && b.mid === mid && b.art === 'beitrag'); });
      delete a.holz[mid];
    }
    var ohne = function (l) { return (l || []).filter(function (x) { return x !== mid; }); };
    a.anwesend = ohne(a.anwesend); a.entschuldigt = ohne(a.entschuldigt);
    if (st === 'da') { a.anwesend.push(mid); a.anwesend = S.members.map(function (m) { return m.id; }).filter(function (x) { return a.anwesend.indexOf(x) >= 0; }); }
    if (st === 'entschuldigt') a.entschuldigt.push(mid);
    if (speichern()) render();
  }

  /* ===== Abendplaner ===== */
  function planerAuf() {
    ui.planer = { w: Sp.wunsch({ kegler: Math.min(20, Math.max(2, anwesende().length)), sekundenJeWurf: S.settings.sekunden, stammspiele: Sp.stammspiele(S.berichte) }), ohne: [], weg: [] };
    oeffne({ art: 'planer' });
  }
  function planJetzt() {
    var x = ui.planer;
    return Sp.streiche(Sp.plane(x.w, katalog().filter(function (s) { return x.ohne.indexOf(s.id) < 0; })), x.weg);
  }
  function auswahl(name, titel, werte, an) {
    return '<label class="field">' + titel + ' <select data-wunsch="' + name + '" id="w-' + name + '">' + Object.keys(werte).map(function (k) { return '<option value="' + k + '"' + (k === an ? ' selected' : '') + '>' + werte[k] + '</option>'; }).join('') + '</select></label>';
  }
  function rPlaner(v) {
    var w = ui.planer.w, p = planJetzt(), n = Sp.planMinuten(p), luft = w.minuten - n;
    var h = kopfzeile('Euer Abend') + '<div class="card"><h2>Wie lange?</h2><div class="seg">' + [1, 2, 3, 4].map(function (s) { return '<button data-act="dauer" data-i="' + s + '" class="' + (w.minuten === s * 60 ? 'on' : '') + '" aria-pressed="' + (w.minuten === s * 60) + '">' + s + ' h</button>'; }).join('') + '</div>' +
      '<h2>Wer spielt?</h2>' + stepper('kegler', w.kegler + ' Kegler', w.kegler > 2, w.kegler < 20) + stepper('bahnen', w.bahnen === 1 ? '1 Bahn' : w.bahnen + ' Bahnen', w.bahnen > 1, w.bahnen < 4) +
      auswahl('gruppe', 'Runde', Sp.RUNDEN, w.gruppe) + auswahl('wunsch', 'Am liebsten', Sp.WUENSCHE, w.wunsch) + schalter('mit-koenig', 'k', 'Mit Königspartie am Ende', w.mitKoenig) + '</div>';
    h += '<div class="card"><h2>Eure Folge <span class="num sub">' + Math.floor(n / 60) + ' h ' + n % 60 + ' min</span></h2><ul class="list folge">' + p.punkte.map(function (x) {
      return '<li><span class="ab num">' + Math.floor(x.beginn / 60) + ':' + pad(x.beginn % 60) + '</span><div class="grow"><div class="folgekopf"><b class="' + (x.art === 'spiel' ? '' : 'leicht') + '">' + esc(x.titel) + '</b><span class="num sub">' + x.minuten + ' min</span></div><small>' + esc(x.rechnung).replace(/ min/g, '&nbsp;min').replace('= ', '=&nbsp;') + '</small>' +
        (x.spielID ? '<div class="folgeknoepfe"><button class="linkbtn" data-act="tauschen" data-id="' + esc(x.spielID) + '" aria-label="' + esc(x.titel) + ' tauschen">Tauschen</button><button class="linkbtn" data-act="streichen" data-id="' + esc(x.spielID) + '" aria-label="' + esc(x.titel) + ' streichen">Streichen</button></div>' : '') + '</div></li>';
    }).join('') + '</ul><button class="btn block" data-act="andere-folge">' + ICON.misch + 'Andere Folge</button>' + (luft > 0 ? '<p class="hint">' + (luft === 1 ? '1 Minute' : luft + ' Minuten') + ' Luft.</p>' : '') + '</div>';
    h += '<div class="card">' + stepper('sekunden', w.sekundenJeWurf + ' Sekunden je Wurf', w.sekundenJeWurf > 15, w.sekundenJeWurf < 90) + '<p class="hint">Mit Kugel holen, werfen und eintragen. 35 Sekunden sind eine Annahme. Dauert es bei euch länger, stellt es hier um.</p></div>';
    h += '<div class="leiste"><button class="btn pri block gross" data-act="plan-start"' + (p.punkte.some(function (x) { return x.art === 'spiel'; }) ? '' : ' disabled') + '>Abend starten</button></div>';
    v.innerHTML = h;
  }

  /* ===== Spiele ===== */
  function dauer(s) { return Sp.minuten(s, Sp.wunsch({ kegler: Math.max(2, anwesende().length) })); }
  function treffer() {
    var f = ui.filter, n = anwesende().length, q = f.suche.trim().toLocaleLowerCase('de');
    return katalog().filter(function (s) {
      return (!f.art || s.art === f.art) && (!f.gefuehrt || s.gefuehrt) && (!f.kurz || dauer(s) <= 20) && (!f.passend || Sp.passt(s, n)) && (!q || (s.name + ' ' + s.kurz).toLocaleLowerCase('de').indexOf(q) >= 0);
    });
  }
  function spielliste() {
    var l = treffer();
    return '<h2 class="gruppe" role="status">' + (l.length === 1 ? '1 Spiel' : l.length + ' Spiele') + '</h2><div class="card"><ul class="list">' + l.map(function (s) {
      return '<li><button class="zeile" data-act="spiel-auf" data-id="' + esc(s.id) + '"><span class="zeichen ' + esc(s.art) + '">' + G.lampen(s.lampen, 'lampen', 'rgba(255,255,255,.13)') + '</span><span class="grow"><b>' + esc(s.name) + '</b><span class="kurz">' + esc(s.kurz) + '</span><small>' + ART[s.art] + ' · ' + esc(s.schwierigkeit) + ' · ' + dauer(s) + '&nbsp;min' + (s.gefuehrt ? ' · geführt' : '') + '</small></span></button></li>';
    }).join('') + (l.length ? '' : '<li class="muted">Kein Spiel passt zu diesem Filter.</li>') + '</ul></div>';
  }
  function rSpiele(v) {
    var f = ui.filter, chip = function (k, t, an) { return '<button class="chip' + (an ? ' on' : '') + '" data-act="filter" data-f="' + k + '" aria-pressed="' + !!an + '">' + t + '</button>'; };
    v.innerHTML = '<h1>Spiele</h1><div class="holzkopf">' + G.dielen(6) + G.kegelreihe() + '</div><input type="search" id="suche" placeholder="Spiel suchen" aria-label="Spiel suchen" value="' + esc(f.suche) + '">' +
      '<div class="chips filter">' + chip('alle', 'Alle', !f.art && !f.gefuehrt && !f.kurz && !f.passend) + Object.keys(ART).map(function (a) { return chip(a, ART[a], f.art === a); }).join('') + chip('gefuehrt', 'Geführt', f.gefuehrt) + chip('kurz', 'Bis 20 min', f.kurz) + chip('passend', 'Passt zu ' + anwesende().length, f.passend) + '</div>' +
      '<div id="spielliste">' + spielliste() + '</div><button class="btn block" data-act="eigenes">' + ICON.plus + 'Eigenes Spiel anlegen</button>';
    $('#suche').oninput = function (e) { f.suche = e.target.value; $('#spielliste').innerHTML = spielliste(); };
  }
  function eigenesSpiel() {
    dialog('<h2>Eigenes Spiel</h2><label class="field">Name des Spiels <input type="text" name="name" required maxlength="40" autocomplete="off"></label>' +
      '<label class="field">Art <select name="art">' + Object.keys(ART).map(function (a) { return '<option value="' + a + '"' + (a === 'klassiker' ? ' selected' : '') + '>' + ART[a] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">So geht es: eine Regel je Zeile <textarea name="regeln" rows="4" maxlength="1500"></textarea></label><label class="field">Würfe je Kegler <input type="number" name="wuerfe" inputmode="numeric" min="1" max="30" value="5" required></label><p class="hint">Damit rechnet der Abendplaner die Dauer.</p>', function (f) {
        var n = f.name.value.trim(), w = Math.min(30, Math.max(1, parseInt(f.wuerfe.value, 10) || 5)); if (!n) return false;
        var r = f.regeln.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        S.eigeneSpiele.push({ id: 'eigen-' + uid(), name: n, art: f.art.value, kurz: 'Ein Spiel von euch.', kegler: [1, 30], wuerfeJeKegler: w, erklaerMinuten: 2, schwierigkeit: 'leicht', inTeams: f.art.value === 'gruppe', gefuehrt: false,
          material: 'Kugeln und Kegel', regeln: r.length ? r : ['So wie ihr es kennt.'], wertung: 'Ihr tragt ein, wer gewonnen hat.', varianten: [], lampen: Sp.bild([1, 5, 9]), eigenes: true });
        if (speichern()) { render(); toast(n + ' ist im Katalog'); }
      });
  }
  function rSpiel(v) {
    var s = spiel(oben().id); if (!s) { zurueck(); return; }
    v.innerHTML = kopfzeile(s.name) + '<div class="halle rund-gross">' + G.bahnblick(s.lampen, 'bahn') + '</div><p class="satz">' + esc(s.kurz) + '</p><p class="sub">' + ART[s.art] + ' · ' + esc(s.schwierigkeit) + ' · ' + s.kegler[0] + '&nbsp;bis&nbsp;' + s.kegler[1] + '&nbsp;Kegler · ' + s.wuerfeJeKegler + '&nbsp;' + (s.wuerfeJeKegler === 1 ? 'Wurf' : 'Würfe') + ' je Kegler</p>' +
      '<div class="card">' + regelnHtml(s) + '</div><div class="leiste"><button class="btn pri block gross" data-act="spiel-start" data-id="' + esc(s.id) + '">' + (s.gefuehrt ? 'Spiel starten' : 'Ergebnis eintragen') + '</button></div>';
  }
  function spielStarten(id) {
    var s = spiel(id); if (!s) return;
    var auf = function () { var x = { art: 'start', id: id, dabei: anwesende().map(function (m) { return m.id; }), sieger: [], teams: [] }; losen(x, s); oeffne(x); };
    if (!s.gefuehrt || !S.partie) { auf(); return; }
    dialog('<h2>Es läuft noch ein Spiel</h2><button type="button" class="btn warn block" id="neustart">Verwerfen und neu starten</button>', function () { setTimeout(function () { if (laufend()) oeffne({ art: 'partie' }); else auf(); }, 0); }, {
      ok: 'Weiterspielen', keinFokus: true, init: function (f) { f.querySelector('#neustart').onclick = function () { $('#dlg').close(); delete S.partie; if (speichern()) auf(); }; } });
  }

  /* Wer spielt mit? Bei nicht geführten Spielen stattdessen: Wer hat gewonnen? */
  function losen(x, s) { x.teams = s.gefuehrt && s.inTeams ? Sp.auslosen(x.dabei.length) : []; }
  function rStart(v) {
    var x = oben(), s = spiel(x.id), da = anwesende(); if (!s) { zurueck(); return; }
    var mit = da.filter(function (m) { return x.dabei.indexOf(m.id) >= 0; }), ok = Sp.passt(s, mit.length);
    var h = kopfzeile(s.name) + '<div class="card"><h2>Wer spielt mit?</h2>' + da.map(function (m) { return schalter('dabei', m.id, m.name, x.dabei.indexOf(m.id) >= 0); }).join('') + (ok ? '' : '<p class="hint offen">' + esc(s.name) + ' geht mit ' + s.kegler[0] + ' bis ' + s.kegler[1] + ' Keglern.</p>') + '</div>';
    if (x.teams.length && ok) h += '<div class="card"><h2>Teams</h2><ul class="list">' + x.teams.map(function (t, i) { return '<li><span class="grow"><b>' + Sp.TEAMS[i] + '</b><small class="teamnamen">' + esc(t.map(function (k) { return mit[k].name; }).join(', ')) + '</small></span></li>'; }).join('') + '</ul><button class="btn block" data-act="losen">' + ICON.misch + 'Neu auslosen</button></div>';
    if (!s.gefuehrt) h += '<div class="card"><h2>Wer hat gewonnen?</h2>' + mit.map(function (m) { var an = x.sieger.indexOf(m.id) >= 0; return '<button class="zeile sieger" data-act="sieger" data-id="' + esc(m.id) + '" aria-pressed="' + an + '"><span class="grow">' + esc(m.name) + '</span>' + (an ? '<span class="akzent">' + ICON.krone + '</span>' : '') + '</button>'; }).join('') + '</div>';
    h += '<div class="leiste"><button class="btn pri block gross" data-act="los"' + (ok && (s.gefuehrt || x.sieger.length) ? '' : ' disabled') + '>' + (s.gefuehrt ? 'Los geht’s' : 'In die Clubchronik') + '</button></div>';
    v.innerHTML = h;
  }
  function losGehts() {
    var x = oben(), s = spiel(x.id), mit = anwesende().filter(function (m) { return x.dabei.indexOf(m.id) >= 0; });
    if (s.gefuehrt) {
      S.partie = Sp.neuePartie({ id: uid(), spielID: s.id, spieler: mit.map(function (m) { return { id: m.id, name: m.name }; }), teams: x.teams, beginn: Date.now() });
      if (!speichern()) return;
      ui.gefallen = 0; ui.pudel = false; ui.titel = true; ersetzeSeite({ art: 'partie' }); return;
    }
    var a = offenerAbend(), sieger = mit.filter(function (m) { return x.sieger.indexOf(m.id) >= 0; }), rest = mit.filter(function (m) { return x.sieger.indexOf(m.id) < 0; });
    berichtDazu({ id: uid(), spielID: s.id, name: s.name, aid: a ? a.id : null, datum: a ? a.datum : heute(), ende: Date.now(), koenig: s.art === 'koenig',
      werte: sieger.concat(rest).map(function (m, i) { return { mid: m.id, platz: i < sieger.length ? 1 : sieger.length + 1, holz: 0, wuerfe: 0, pudel: 0, kraenze: 0, alleNeune: 0 }; }) });
    if (!speichern()) return;
    alleZu(); render(); toast(s.name + ' steht in der Clubchronik');
  }
  function berichtDazu(b) {
    S.berichte.push(b);
    var pl = planLage(), p = pl && pl.punkte.filter(function (x) { return x.spielID === b.spielID && pl.p.erledigt.indexOf(x.id) < 0; })[0];
    if (p) planHaken(p.id);
  }

  /* ===== Partie ===== */
  var strich = function (t) { return t === '·' ? '–' : t; };
  function rPartie(v) {
    var x = laufend(); if (!x) { v.innerHTML = kopfzeile('Kein Spiel') + '<div class="card"><p>Gerade läuft kein Spiel.</p></div>'; return; }
    if (x.l.ergebnis) { rEhrung(v, x); return; }
    var l = x.l, p = x.p, baum = x.s.id === 'tannenbaum', z = l.tafel.filter(function (t) { return t.amZug; })[0], letzt = l.protokoll[l.protokoll.length - 1], n = Sp.naechster(p);
    ui.gefallen &= l.steht;
    var h = kopfzeile(x.s.name, '<button class="rund" data-act="regeln" aria-label="Regeln">' + ICON.frage + '</button>', 'verlassen');
    h += '<div class="tafel dran" role="status"><div class="oben"><span class="grow">' + Sp.rundentext(l) + (p.teams.length && z ? ' · ' + esc(z.name) : '') + '</span>' + (letzt ? '<span>zuletzt ' + letzt.wurf.holz + '</span>' + (letzt.wurf.bild !== null ? G.lampen(letzt.wurf.bild, 'lampen mini') : '') : '') + '</div>' +
      '<div class="wer"><b>' + esc(p.spieler[l.amZug].name) + '</b>' + (z && !baum ? '<span class="num">' + esc(z.wert === '' ? z.felder.map(strich).join(' ') : strich(z.wert)) + '</span>' : '') + '</div><p>' + esc(l.auftrag) + '</p>' +
      '<div class="bereit">' + (n === null ? '&nbsp;' : ICON.pfeil + '<span>Bereit machen: ' + esc(p.spieler[n].name) + '</span>') + '</div></div>';
    if (!l.wahl.length) {
      h += '<div class="kegelfeld" role="group" aria-label="Kegelbild">' + G.dielen(9) + '<div class="feld">' + G.VON_HINTEN.filter(function (k) { return Sp.enthaelt(l.steht, k); }).map(function (k) {
        var pt = G.PLATZ[k], m = 1 + 0.05 * pt[1], an = Sp.enthaelt(ui.gefallen, k);
        return '<button class="kegelknopf' + (pt[0] < 0 ? ' links' : '') + '" data-act="kegel" data-k="' + k + '" aria-pressed="' + an + '" aria-label="Kegel ' + k + ', ' + G.NAMEN[k] + ', gefallen" style="left:' + ((150 + 50 * pt[0]) / 3).toFixed(2) + '%;top:' + ((52 + 47 * pt[1]) / 2.9).toFixed(2) + '%"><i style="width:' + (37 * m / 0.56).toFixed(1) + '%;height:' + (85 * m / 0.62).toFixed(1) + '%">' + G.kegel(k === 5) + '</i></button>';
      }).join('') + '</div></div>';
      var zahl = function (i, t) { return '<button class="zahl num" data-act="zahl" data-i="' + i + '" aria-label="' + (i === 0 ? 'Pudel, null Holz' : i + ' Holz') + '">' + (t || i) + '</button>'; };
      h += l.nurBild ? '<div class="zahlen zwei">' + zahl(0) + zahl(Sp.anzahl(l.steht), 'Alle ' + Sp.anzahl(l.steht)) + '</div><p class="hint mitte">Hier zählt, welche Kegel stehen bleiben. Tippt sie oben an.</p>'
        : '<div class="zahlen">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return zahl(i); }).join('') + '</div>';
    }
    if (l.tafel.length > 1) h += '<div class="tafel"><small>Anzeigetafel</small><ul>' + l.tafel.map(function (t) {
      var felder = baum ? '' : t.felder.map(function (f) { return '<i class="num">' + (f === '·' ? '' : esc(f)) + '</i>'; }).join('');
      return '<li class="' + (t.amZug ? 'am' : '') + (t.raus ? ' raus' : '') + '"><div class="tz"><b>' + esc(t.name) + '</b>' + (t.amZug ? '<span class="sr">, am Zug</span>' : '') + (t.raus ? '<span class="sr">, ausgeschieden</span>' : '') + felder + (t.wert === '' ? '' : '<span class="num wert">' + esc(strich(t.wert)) + '</span>') + '</div>' +
        (baum ? '<div class="baum" aria-hidden="true">' + t.felder.map(function (f, i) { return '<i class="' + (+f ? '' : 'leer0') + '">' + (i + 1) + '<em>' + '•'.repeat(+f) + '</em></i>'; }).join('') + '</div>' : '') + '</li>';
    }).join('') + '</ul></div>';
    h += '<div class="leiste">' + (l.wahl.length ? '<div class="wahl">' + l.wahl.map(function (t, i) { return '<button class="btn pri gross" data-act="wahl" data-i="' + i + '"' + (l.gesperrt.indexOf(i) >= 0 ? ' disabled' : '') + '>' + esc(t) + '</button>'; }).join('') + '</div>'
      : '<button class="btn pri block gross" id="eintragen" data-act="eintragen"></button>') +
      '<button class="linkbtn block" data-act="wurf-zurueck"' + (p.eingaben.length ? '' : ' disabled') + '>' + ICON.undo + 'Letzten Wurf zurück</button></div>';
    v.innerHTML = h; eintragenText();
  }
  function eintragenText() { var b = $('#eintragen'); if (!b) return; b.disabled = !ui.gefallen; b.textContent = ui.gefallen ? Sp.anzahl(ui.gefallen) + ' Holz eintragen' : 'Kegel oder Zahl antippen'; }
  function kegelTippen(btn) {
    var k = +btn.dataset.k; ui.gefallen ^= Sp.bild([k]);
    btn.setAttribute('aria-pressed', Sp.enthaelt(ui.gefallen, k)); haptik(); eintragenText();
  }
  function eingabe(e, w) {
    if (!S.partie || !Sp.gib(S.partie, e)) return;
    ui.gefallen = 0; if (!speichern()) return;
    render();
    if (w && Sp.istAlleNeune(w)) feier(Sp.VOLL, 'Alle Neune!', 'Ein Wurf, und die Bahn ist leer.');
    else if (w && Sp.istKranz(w)) feier(Sp.KRANZ, 'Kranz!', 'Acht liegen, der König steht.');
  }
  function werfen(n) {
    var l = laufend().l;
    var w = n == null ? Sp.wurfBild(ui.gefallen, l.steht) : n === 0 ? Sp.wurfBild(0, l.steht) : n === Sp.anzahl(l.steht) ? Sp.wurfBild(l.steht, l.steht) : Sp.wurfZahl(n);
    eingabe(Sp.eWurf(w), w);
  }
  // Kurzer Jubel über der ganzen Fläche; tippen schließt ihn sofort.
  var feierT;
  function feier(b, titel, text) {
    var f = $('#feier'), zu = function () { clearTimeout(feierT); if (f.hidden) return; f.hidden = true; f.innerHTML = ''; titelFokus(); };
    f.innerHTML = G.lampen(b, 'lampen', null, [1, 2, 3, 6, 8, 9, 7, 4, 5]) + '<b>' + titel + '</b><span>' + text + '</span>';
    f.hidden = false; f.focus(); f.onclick = zu; clearTimeout(feierT); feierT = setTimeout(zu, 2400);
  }
  function verlassen() {
    dialog('<h2>Spiel verlassen?</h2><button type="button" class="btn warn block" id="verwerfen">' + ICON.weg + 'Spiel verwerfen</button>', function () { zurueck(); }, {
      ok: 'Später weiterspielen', abbrechen: 'Zurück zum Spiel', keinFokus: true, init: function (f) { f.querySelector('#verwerfen').onclick = function () { $('#dlg').close(); delete S.partie; speichern(); zurueck(); }; } });
  }

  /* ===== Ehrung ===== */
  function fertigerBericht(x) { var a = offenerAbend(); return Sp.bericht(x.p, x.s, { aid: a ? a.id : null, datum: a ? a.datum : heute(), ende: Date.now() }); }
  // Gäste werden nicht Kegelkönig.
  function koenigVon(x) {
    var s = x.l.ergebnis.plaetze[0]; if (x.s.art !== 'koenig' || s.length !== 1) return null;
    var m = mitglied(x.p.spieler[s[0]].id); return m && !m.gast ? m : null;
  }
  function rEhrung(v, x) {
    var p = x.p, e = x.l.ergebnis, pl = e.plaetze, s = pl[0], b = fertigerBericht(x), kg = koenigVon(x), name;
    if (p.teams.length) { name = 'Unentschieden'; p.teams.forEach(function (t, i) { if (t.length === s.length && t.every(function (y) { return s.indexOf(y) >= 0; })) name = Sp.TEAMS[i]; }); }
    else if (x.s.id === 'fuchsjagd' && pl[pl.length - 1].length === 1) name = 'Die Jäger';
    else name = s.map(function (i) { return p.spieler[i].name; }).join(', ');
    var einzeln = !p.teams.length && pl.length >= 3 && pl.slice(0, 3).every(function (g) { return g.length === 1; });
    var stufe = function (n) { return '<div class="stufe s' + n + '">' + (n > 1 ? '<span>' + esc(p.spieler[pl[n - 1][0]].name) + '</span>' : '') + G.dielen(n === 1 ? 4 : n === 2 ? 3 : 2) + '<b>' + n + '</b></div>'; };
    var h = kopfzeile(x.s.name, '', 'verlassen') + '<div class="buehne">' + G.lampen(Sp.VOLL, 'lampen', null, [1, 2, 3, 4, 5, 6, 7, 8, 9]) + G.kegel(!!kg, 'siegkegel') + '<div class="podest' + (einzeln ? '' : ' allein') + '" aria-hidden="true">' + (einzeln ? stufe(2) : '') + stufe(1) + (einzeln ? stufe(3) : '') + '</div>' +
      '<p class="sub">' + (kg ? 'Kegelkrone des Abends' : esc(x.s.name)) + '</p><h2 class="siegername">' + esc(name) + '</h2><p class="sub">' + esc(e.satz) + '</p></div>';
    var neu = Sp.abzeichenNeu(b, S.berichte, S.abende);
    if (neu.length) h += '<div class="card"><h2>Neu verdient</h2>' + neu.map(function (n) { return '<p class="sub">' + esc(mname(n.mid)) + '</p>' + raster(n.abzeichen); }).join('') + '</div>';
    // Was gezählt hat, steht auf der Tafel. Nur bei Teams und Rollen zeigt die Liste das geworfene Holz.
    var stand = function (w) {
      var i = p.spieler.findIndex(function (y) { return y.id === w.mid; }), z = !p.teams.length && x.l.tafel.filter(function (t) { return t.id === i; })[0], t = z ? (z.wert === '' ? z.felder.join('') : z.wert) : '';
      return /^-?\d+$/.test(t) ? t : w.holz + ' Holz';
    };
    h += '<div class="card"><ul class="list">' + b.werte.map(function (w) { return '<li' + (w.platz === 1 ? ' class="erster"' : '') + '><span class="num platzzahl">' + w.platz + '.</span><span class="grow">' + esc(mname(w.mid)) + '</span><span class="num muted">' + stand(w) + '</span></li>'; }).join('') + '</ul></div>';
    var n = b.werte.reduce(function (y, w) { return y + w.pudel; }, 0), ps = strafe('pudel'), buch = n > 0 && ps && offenerAbend();
    if (kg || buch) h += '<div class="card">' + (kg ? schalter('titel', 't', kg.name + ' als Kegelkönig des Monats eintragen', ui.titel) : '') + (buch ? schalter('pudel', 'p', n + ' Pudel in die Clubkasse buchen (je ' + euro(ps.cent) + ')', ui.pudel) : '') + '</div>';
    h += '<div class="leiste"><button class="btn pri block gross" data-act="chronik">In die Clubchronik</button><button class="linkbtn block" data-act="wurf-zurueck">' + ICON.undo + 'Letzten Wurf zurück</button></div>';
    v.innerHTML = '<div class="ehrung">' + h + '</div>';
  }
  function partieAbschliessen() {
    var x = laufend(); if (!x || !x.l.ergebnis) return;
    var b = fertigerBericht(x), kg = koenigVon(x), a = offenerAbend(), ps = strafe('pudel');
    if (ui.pudel && a && ps) b.werte.forEach(function (w) {
      if (!mitglied(w.mid)) return;
      for (var i = 0; i < w.pudel; i++) { var z = { id: uid(), ts: Date.now(), art: 'strafe', mid: w.mid, aid: a.id, datum: a.datum, key: ps.id, text: ps.name, cent: ps.cent }; S.buchungen.push(z); ui.undo.push(z.id); }
    });
    if (ui.titel && kg) S.koenige[b.datum.slice(0, 7)] = kg.id;
    berichtDazu(b); delete S.partie;
    if (!speichern()) return;
    alleZu(); ui.tab = 'heute'; render(); window.scrollTo(0, 0); toast(x.s.name + ' steht in der Clubchronik');
  }

  /* ===== Club ===== */
  function clubMonat() { var a = aktuellerAbend(); return (a ? a.datum : heute()).slice(0, 7); }
  function rClub(v) {
    var mon = clubMonat(), k = S.koenige[mon], pk = pudelKoenigMonat(mon), vs = !k && koenigVorschlag(mon), mn = MONATE[+mon.slice(5) - 1];
    var h = '<div class="titelzeile"><h1>' + esc(S.settings.club) + '</h1><button class="rund" data-act="mehr" aria-label="Einstellungen">' + ICON.zahnrad + '</button></div>';
    h += '<div class="koenigskarte"><div class="kk">' + G.kegel(true, 'koenigskegel') + '<div class="grow"><span>Kegelkönig im ' + mn + '</span>' + (k ? '<b class="gold">' + esc(mname(k)) + '</b>' : '<b>Noch offen</b><span>Eine Königspartie entscheidet.</span>') + '</div></div>' +
      (pk ? '<p>Pudelkönig: ' + esc(pk.ids.map(mname).join(', ')) + ' mit ' + (pk.n === 1 ? 'einem Pudel' : pk.n + ' Pudeln') + '. Übung macht den Meister.</p>' : '') + (vs ? '<button class="linkbtn gold" data-act="kroenen">' + esc(mname(vs.mid)) + ' nach Abendwertung krönen</button>' : '') + '</div>';
    h += '<div class="card"><h2>Was der Club geschafft hat</h2>' + raster(Sp.abzeichenClub(S.berichte, S.abende)) + '</div>';
    h += '<div class="card"><h2>Kegler</h2><ul class="list">' + aktive().map(function (m) {
      var n = Sp.abzeichenPerson(m.id, S.berichte, S.abende).filter(function (a) { return a.verdient; }).length;
      return '<li><button class="zeile" data-act="person" data-id="' + esc(m.id) + '"><span class="grow">' + esc(m.name) + (m.gast ? ' <span class="badge">Gast</span>' : '') + '</span><span class="muted">' + n + ' Abzeichen</span>' + ICON.weiter + '</button></li>';
    }).join('') + '</ul></div>';
    var c = S.berichte.slice().sort(function (a, b) { return b.ende - a.ende; }).slice(0, 30);
    h += '<div class="card"><h2>Clubchronik</h2>' + (c.length ? '' : '<p class="muted">Hier stehen eure Spiele, sobald das erste zu Ende ist.</p>') + '<ul class="list chronik">' + c.map(function (b) {
      return '<li><span class="grow"><b>' + esc(b.name) + '</b><small>' + (b.koenig ? ICON.krone : '') + esc(Sp.siegerVon(b).map(mname).join(', ')) + '</small></span><small class="muted">' + esc(datumLang(b.datum)) + '</small></li>'; }).join('') + '</ul></div>';
    v.innerHTML = h;
  }

  /* ===== Kasse ===== */
  function rKasse(v) {
    v.innerHTML = '<h1>Clubkasse</h1><div class="seg">' + [['heute', 'Heute'], ['konten', 'Konten'], ['stat', 'Statistik']].map(function (x) { return '<button data-act="kassenteil" data-z="' + x[0] + '" class="' + (ui.kasse === x[0] ? 'on' : '') + '" aria-pressed="' + (ui.kasse === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div><div id="kassenteil"></div>';
    ({ heute: rAbend, konten: rKonten, stat: rStat })[ui.kasse]($('#kassenteil'));
  }

  /* ---------- Aktionen der neuen Bereiche ---------- */
  function neueAktion(el, id, i) {
    var x = oben(), w = ui.planer && ui.planer.w, f = ui.filter, um = function (l, y) { var n = l.indexOf(y); if (n >= 0) l.splice(n, 1); else l.push(y); };
    switch (el.dataset.act) {
      case 'zurueck': zurueck(); break;
      case 'mehr': oeffne({ art: 'mehr' }); break;
      case 'da': oeffne({ art: 'da' }); break;
      case 'status': setzeStatus(id, el.dataset.z); break;
      case 'abend-beginnen': neuerAbend(); if (speichern()) render(); break;
      case 'zu-spiele': zuTab('spiele'); break;
      case 'planer': planerAuf(); break;
      case 'plan-menue': planMenue(); break;
      case 'haken': planHaken(i); if (speichern()) render(); break;
      case 'dauer': w.minuten = i * 60; render(); break;
      case 'mit-koenig': w.mitKoenig = !w.mitKoenig; render(); break;
      case 'plus':
        var d = +el.dataset.d;
        if (el.dataset.f === 'kegler') w.kegler = Math.min(20, Math.max(2, w.kegler + d));
        if (el.dataset.f === 'bahnen') w.bahnen = Math.min(4, Math.max(1, w.bahnen + d));
        if (el.dataset.f === 'sekunden') { w.sekundenJeWurf = Math.min(90, Math.max(15, w.sekundenJeWurf + 5 * d)); S.settings.sekunden = w.sekundenJeWurf; if (!speichern()) return; }
        render(); break;
      case 'tauschen': ui.planer.ohne.push(id); render(); break;
      case 'streichen': ui.planer.weg.push(id); render(); break;
      case 'andere-folge': ui.planer.ohne = ui.planer.ohne.concat(ui.planer.weg); ui.planer.weg = []; w.variante++; render(); break;
      case 'plan-start':
        var plan = planJetzt(), a = offenerAbend() || neuerAbend();
        S.plan = { plan: plan, beginn: Date.now(), aid: a.id, erledigt: [] };
        if (!speichern()) return;
        alleZu(); ui.tab = 'heute'; render(); window.scrollTo(0, 0); break;
      case 'filter':
        var k = el.dataset.f;
        if (k === 'alle') { f.art = null; f.gefuehrt = f.kurz = f.passend = false; } else if (ART[k]) f.art = f.art === k ? null : k; else f[k] = !f[k];
        render(); break;
      case 'eigenes': eigenesSpiel(); break;
      case 'spiel-auf': oeffne({ art: 'spiel', id: id }); break;
      case 'spiel-start': spielStarten(id); break;
      case 'dabei': um(x.dabei, id); x.sieger = x.sieger.filter(function (y) { return x.dabei.indexOf(y) >= 0; }); losen(x, spiel(x.id)); render(); break;
      case 'losen': losen(x, spiel(x.id)); render(); break;
      case 'sieger': um(x.sieger, id); render(); break;
      case 'los': losGehts(); break;
      case 'weiter': ui.gefallen = 0; ui.pudel = false; ui.titel = true; oeffne({ art: 'partie' }); break;
      case 'verlassen': verlassen(); break;
      case 'regeln': (function (s) { dialog('<h2>' + esc(s.name) + '</h2>' + regelnHtml(s), null, { abbrechen: 'Fertig', keinFokus: true }); })(laufend().s); break;
      case 'kegel': kegelTippen(el); break;
      case 'zahl': werfen(i); break;
      case 'eintragen': if (ui.gefallen) werfen(null); break;
      case 'wahl': eingabe(Sp.eWahl(i)); break;
      case 'wurf-zurueck': if (S.partie && S.partie.eingaben.length) { Sp.zurueck(S.partie); ui.gefallen = 0; if (speichern()) render(); } break;
      case 'titel': ui.titel = !ui.titel; render(); break;
      case 'pudel': ui.pudel = !ui.pudel; render(); break;
      case 'chronik': partieAbschliessen(); break;
      case 'kroenen': (function (m) { var v = koenigVorschlag(m); if (v) { S.koenige[m] = v.mid; if (speichern()) { render(); toast(mname(v.mid) + ' ist Kegelkönig ' + monatName(m)); } } })(clubMonat()); break;
      case 'kassenteil': ui.kasse = el.dataset.z; render(); break;
      case 'farbe': S.settings.farbe = el.dataset.f; if (speichern()) render(); break;
      case 'roh': rohSpeichern(); break;
      case 'kopie-datei': datei('kegler-stand-vor-1.0.json', localStorage.getItem(Sr.KOPIE), 'application/json'); toast('Kopie als Datei gespeichert'); break;
      case 'neu-anfangen': bestaetigen('Mit einem leeren Club neu anfangen? Eine Kopie der Rohdaten bleibt im Browser liegen.', function () { if (!beiseite('')) return; S = Sr.neu(); if (speichern()) render(); }, 'Neu anfangen'); break;
    }
  }
  document.addEventListener('change', function (e) { var k = e.target.dataset && e.target.dataset.wunsch; if (k && ui.planer) { ui.planer.w[k] = e.target.value; render(); } });

  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; if (oben() && oben().art === 'mehr') render(); });

  /* ---------- Ereignisse ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab]');
    if (t) { zuTab(t.dataset.tab); return; }
    var el = e.target.closest('[data-act]');
    if (!el || el.closest('dialog')) return;
    var id = el.dataset.id, i = el.dataset.i != null ? +el.dataset.i : null;
    switch (el.dataset.act) {
      default: neueAktion(el, id, i); break;
      case 'kegler-neu': keglerDialog(null); break;
      case 'kegler-bearb': keglerDialog(mitglied(id)); break;
      case 'kegler-wahl': ui.mid = id; haptik(); render(); break;
      case 'kegler-detail': keglerDetail(id, true); break;
      case 'person': oeffne({ art: 'person', id: id }); break;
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
        dialog('<h2>Neuer Spielbeitrag</h2><label class="field">Name <input type="text" name="name" required maxlength="40"></label>', function (f) {
          var n = f.name.value.trim(); if (!n) return false;
          if (!S.settings.spiele.some(function (x) { return x.name === n; })) S.settings.spiele.push({ id: 'sp-' + uid(), name: n }); speichern(); render();
        }); break;
      case 'spiel-weg': S.settings.spiele.splice(i, 1); speichern(); render(); break;
      case 'periode': S.settings.periode = el.dataset.p; speichern(); render(); toast(el.dataset.p === 'abend' ? 'Beitrag pro Abend: wird beim Abschließen für die Anwesenden gebucht' : 'Beitrag pro Monat: in der Kasse unter Konten buchen'); break;
      case 'theme': S.settings.theme = el.dataset.t; speichern(); render(); break;
      case 'json': S.backupTs = Date.now(); speichern(); datei(backupName(), K.exportJSON(S), 'application/json'); toast('Sicherung gespeichert'); render(); break;
      case 'csv': datei('kegler-kassenbuch-' + stempel() + '.csv', csvText(), 'text/csv;charset=utf-8'); toast('Kassenbuch exportiert'); break;
      case 'import': $('#filein').value = ''; $('#filein').click(); break;
      case 'demo': demo(); break;
      case 'reset':
        dialog('<h2>Alle Daten löschen?</h2><p>Kegler, Abende, Buchungen, Titel und Chronik verschwinden aus der App. Speichert vorher eine Sicherung.</p><p class="hint">Eine letzte Kopie bleibt im Speicher dieses Browsers. Ganz weg ist alles erst, wenn ihr dort die Websitedaten löscht.</p>', function () {
          if (!beiseite('.vorLoeschen')) return;
          var vorher = S; S = Sr.neu(); S.settings.theme = vorher.settings.theme; S.settings.farbe = vorher.settings.farbe;
          if (!speichern()) return;
          allesNeu(); ui.tab = 'heute'; render(); toast('Daten gelöscht');
        }, { ok: 'Alles löschen', keinFokus: true }); break;
    }
  });
  $('#filein').onchange = function (e) { if (e.target.files[0]) importDatei(e.target.files[0]); };

  // Test- und Wartungszugang (nur lokal im Browser)
  window.kegler = { state: function () { return S; }, summe: summe, csvText: csvText, importCSV: function (t) { var m = importCSV(t); render(); return m; }, centAus: centAus, zustand: function () { return zustand.status; },
    zusammenfuehren: function (d) { var m = zusammenfuehren(d); render(); return m; }, koenigVorschlag: koenigVorschlag, pudelKoenigMonat: pudelKoenigMonat, kontoText: kontoText, kassenstandText: kassenstandText, berichtText: berichtText };

  document.body.insertAdjacentHTML('afterbegin', G.DEFS);
  try { history.replaceState({ n: 0 }, ''); } catch (e) {}
  laden(); render();
  if (zustand.status === 'umgestellt') toast('Eure Daten sind übernommen. Eine Kopie des alten Stands liegt bereit.');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    var gesteuert = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (gesteuert) toast('Eine neue Fassung ist da', function () { location.reload(); }, 'Neu laden');
      gesteuert = true;
    });
  }
})();
