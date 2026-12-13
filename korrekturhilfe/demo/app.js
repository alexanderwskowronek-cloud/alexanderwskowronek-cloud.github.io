/* Randnotiz · Klickdummy Stufe 0. Daten nur lokal (localStorage). Keine KI, keine Übertragung. */
(function () {
  'use strict';
  var KEY = 'randnotiz-v1';
  var S;

  /* ---------- Speicher ---------- */
  function neu() {
    return { version: 1, klausur: rnBeispielKlausur(), bew: {}, einst: { blind: false, mischen: false, anrede: 'Sie', modus: 'schueler', anonym: true }, ui: { tab: 'korrektur', sid: 's1', schritt: 'a1', ansicht: 'transkript', fokus: null, offen: {} } };
  }
  function laden() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.version === 1 && d.klausur) return d; } catch (e) {}
    return neu();
  }
  function speichern() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- Hilfen ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid(p) { return p + Math.random().toString(36).slice(2, 8); }
  function K() { return S.klausur; }
  function schueler(id) { return K().schueler.filter(function (x) { return x.id === id; })[0]; }
  function bew(sid) {
    if (!S.bew[sid]) S.bew[sid] = { krit: {}, darst: {}, abzug: 0, gutachten: '', fertig: false };
    return S.bew[sid];
  }
  function alleKrit() { var r = []; K().aufgaben.forEach(function (a) { a.kriterien.forEach(function (k) { r.push({ a: a, k: k }); }); }); return r; }
  function summe(arr, f) { return arr.reduce(function (s, x) { return s + (f(x) || 0); }, 0); }
  /* Zusatzkriterium ("ein weiteres aufgabenbezogenes Kriterium") kann fehlende Punkte ausgleichen, die Teilaufgabe aber nie über ihr Maximum heben. */
  function maxAufgabe(a) { return summe(a.kriterien, function (k) { return k.zusatz ? 0 : +k.max; }); }
  function maxInhalt() { return summe(K().aufgaben, maxAufgabe); }
  function maxDarst() { return summe(K().darstellung, function (d) { return +d.max; }); }
  function pAufgabe(b, a) { return Math.min(maxAufgabe(a), summe(a.kriterien, function (k) { var e = b.krit[k.id]; return e ? +e.p : 0; })); }
  function pInhalt(b) { return summe(K().aufgaben, function (a) { return pAufgabe(b, a); }); }
  function pDarst(b) { return summe(K().darstellung, function (d) { return +(b.darst[d.id] || 0); }); }
  function bewertetAnzahl(b) { return Object.keys(b.krit).length + Object.keys(b.darst).length; }
  function gesamtKriterien() { return alleKrit().length + K().darstellung.length; }

  /* Notenpunkte nach Prozent der erreichbaren Gesamtpunktzahl (Abiturtabelle NRW). */
  var NP_GRENZEN = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 39, 33, 27, 20];
  var SCHLUESSEL = { 'Abitur NRW (95/90/85 …)': NP_GRENZEN, 'Variante 97/93/88 … (Schulbogen)': [97, 93, 88, 84, 80, 76, 71, 67, 63, 59, 54, 50, 42, 33, 25] };
  function grenzen() { var g = K().schluessel; return (g && g.length === 15) ? g : NP_GRENZEN; }
  function notenpunkte(punkte, max) {
    if (!max) return 0;
    var pct = punkte / max * 100, G = grenzen();
    for (var i = 0; i < G.length; i++) if (pct >= G[i] - 1e-9) return 15 - i;
    return 0;
  }
  var NOTEN = ['ungenügend', 'mangelhaft minus', 'mangelhaft', 'mangelhaft plus', 'ausreichend minus', 'ausreichend', 'ausreichend plus', 'befriedigend minus', 'befriedigend', 'befriedigend plus', 'gut minus', 'gut', 'gut plus', 'sehr gut minus', 'sehr gut', 'sehr gut plus'];
  function abzugOptionen() {
    return K().kurs === 'EF'
      ? [[0, 'kein Abzug'], [1, 'Absenkung um eine Notenstufe']]
      : [[0, 'kein Abzug'], [1, '−1 Notenpunkt'], [2, '−2 Notenpunkte']];
  }
  function endNP(b) {
    var np = notenpunkte(pInhalt(b) + pDarst(b), maxInhalt() + maxDarst());
    var a = +b.abzug || 0;
    if (K().kurs === 'EF') return a ? Math.max(0, np - 3) : np;
    return Math.max(0, np - Math.min(2, a));
  }

  /* Belegstellen: Sätze, die ein Stichwort des Kriteriums enthalten (Demo statt KI). */
  function saetze(text) { return String(text || '').split(/(?<=[.!?“])\s+/).filter(function (s) { return s.trim(); }); }
  function belege(text, kws) {
    if (!kws || !kws.length) return [];
    return saetze(text).filter(function (s) { var l = s.toLowerCase(); return kws.some(function (k) { return k && l.indexOf(k.toLowerCase()) >= 0; }); });
  }
  function operatorHinweis(a, text) {
    var op = RN_OPERATOREN[a.operator] || {};
    var l = String(text || '').toLowerCase();
    if (op.afb === 'III') {
      var n = RN_URTEILSMARKER.filter(function (m) { return l.indexOf(m) >= 0; }).length;
      if (n === 0) return { art: 'warn', text: 'Kein abwägendes Urteil erkennbar: Der Text wirkt eher beschreibend als beurteilend.' };
      if (n < 3) return { art: 'info', text: 'Urteilssprache nur vereinzelt erkennbar (' + n + ' Signalwörter). Prüfen, ob das Urteil begründet ist.' };
      return { art: 'ok', text: 'Urteilssprache erkennbar (' + n + ' Signalwörter).' };
    }
    if (op.afb === 'II') {
      var kws = []; a.kriterien.forEach(function (k) { kws = kws.concat(k.stichworte || []); });
      var t = kws.filter(function (k) { return l.indexOf(k) >= 0; }).length;
      if (t < 3) return { art: 'warn', text: 'Wenige Fachbegriffe aus dem Erwartungshorizont: Bezug zur Theorie prüfen.' };
      return { art: 'ok', text: 'Fachbegriffe aus dem Erwartungshorizont vorhanden (' + t + ').' };
    }
    return null;
  }
  function markiere(text, unsicher, fokusSaetze) {
    var h = esc(text);
    (fokusSaetze || []).forEach(function (s) { var e = esc(s); h = h.split(e).join('<mark class="beleg">' + e + '</mark>'); });
    (unsicher || []).forEach(function (w) { var e = esc(w); h = h.split(e).join('<span class="unsicher" title="unsicher erkannt">' + e + '</span>'); });
    return h;
  }
  function reihenfolge() {
    var l = K().schueler.slice();
    if (S.einst.mischen) l.sort(function (x, y) { return hash(x.id) - hash(y.id); });
    return l;
  }
  function stamm() { return (K().stamm || 'Der Prüfling') + ' …'; }
  function label(x) {
    if (S.einst.modus === 'aufgabe' && S.einst.anonym) { var l = reihenfolge(); return 'Nr. ' + (l.indexOf(x) + 1); }
    return x.kuerzel;
  }
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; }

  /* ---------- Gutachten-Entwurf (aus den Entscheidungen der Lehrkraft, ohne KI) ---------- */
  function gutachten(s, b) {
    var du = S.einst.anrede === 'du', L = [];
    var anr = du ? 'Du' : 'Sie';
    L.push('Gutachten zur Klausur „' + K().titel + '“ – ' + s.kuerzel + ' (' + K().kurs + ' ' + K().kursart + ')');
    L.push(anr + (du ? ' hast' : ' haben') + ' in dieser Klausur ' + (pInhalt(b) + pDarst(b)) + ' von ' + (maxInhalt() + maxDarst()) + ' Punkten erreicht. Im Einzelnen:');
    L.push('');
    K().aufgaben.forEach(function (a) {
      L.push('Aufgabe ' + a.nr + ' (' + a.operator + ', AFB ' + ((RN_OPERATOREN[a.operator] || {}).afb || '–') + '): ' + pAufgabe(b, a) + ' von ' + maxAufgabe(a) + ' Punkten');
      var gut = [], teil = [], fehlt = [];
      a.kriterien.forEach(function (k) {
        var e = b.krit[k.id]; if (!e) return;
        var t = k.text.replace(/\.$/, '');
        if (e.s === 'ja') gut.push(t); else if (e.s === 'teil') teil.push(t); else if (!k.zusatz) fehlt.push(t);
      });
      gut.forEach(function (t) { L.push('  ✓ gelungen: ' + t); });
      teil.forEach(function (t) { L.push('  ◐ ansatzweise: ' + t); });
      fehlt.forEach(function (t) { L.push('  ✗ fehlt: ' + t); });
      L.push('');
    });
    L.push('Darstellungsleistung: ' + pDarst(b) + ' von ' + maxDarst() + ' Punkten');
    L.push('');
    var np = endNP(b);
    L.push('Gesamt: ' + (pInhalt(b) + pDarst(b)) + ' von ' + (maxInhalt() + maxDarst()) + ' Punkten' + (b.abzug ? ', Abzug sprachliche Richtigkeit berücksichtigt' : '') + ' → ' + np + ' Notenpunkte (' + NOTEN[np] + ').');
    L.push('');
    L.push('[Entwurf aus deinen Entscheidungen – bitte sprachlich überarbeiten, Satzanfänge anpassen und freigeben.]');
    return L.join('\n');
  }

  /* ---------- Darstellung ---------- */
  var app = document.getElementById('app');
  function render() {
    var t = S.ui.tab, h = '';
    if (t === 'korrektur') h = vKorrektur();
    else if (t === 'kurs') h = vKurs();
    else if (t === 'matrix') h = vMatrix();
    else h = vMehr();
    app.innerHTML = h;
    document.querySelectorAll('.tabbar button').forEach(function (b) { b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'); });
    var s = schueler(S.ui.sid);
    document.getElementById('kopfinfo').textContent = t === 'korrektur' && s ? label(s) : K().kurs + ' ' + K().kursart;
    speichern();
  }

  function seg(name, wert, optionen) {
    return '<div class="seg" role="tablist">' + optionen.map(function (o) {
      return '<button data-act="' + name + '" data-v="' + esc(o[0]) + '" aria-pressed="' + (String(o[0]) === String(wert)) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }

  function vKorrektur() {
    var liste = reihenfolge();
    if (!liste.length) return '<section class="card"><h2>Noch keine Klausuren erfasst</h2><p class="sub">Lege unter „Matrix“ Schülerkürzel und Texte an oder lade die Beispielklausur unter „Mehr“.</p></section>';
    if (!schueler(S.ui.sid)) S.ui.sid = liste[0].id;
    var s = schueler(S.ui.sid), b = bew(s.id);
    if (S.einst.modus == null) { S.einst.modus = 'schueler'; S.einst.anonym = true; }
    var h = seg('modus', S.einst.modus, [['schueler', 'Nach Schüler'], ['aufgabe', 'Nach Aufgabe']]);
    h += '<div class="chips">' + liste.map(function (x) {
      var bx = bew(x.id), st = bx.fertig ? 'fertig' : (bewertetAnzahl(bx) ? 'laeuft' : 'offen');
      return '<button class="chip ' + st + '" data-act="sid" data-v="' + x.id + '" aria-pressed="' + (x.id === s.id) + '">' + esc(label(x)) + '</button>';
    }).join('') + '</div>';
    var schritte = K().aufgaben.map(function (a) { return [a.id, 'A' + a.nr]; }).concat([['darst', 'Darst.'], ['erg', 'Ergebnis']]);
    h += seg('schritt', S.ui.schritt, schritte);
    var a = K().aufgaben.filter(function (x) { return x.id === S.ui.schritt; })[0];
    if (a) h += vAufgabe(s, b, a);
    else if (S.ui.schritt === 'darst') h += vDarst(s, b);
    else h += vErgebnis(s, b);
    if (S.ui.schritt !== 'erg') h += weiterKnopf(liste, s);
    return h;
  }
  function weiterKnopf(liste, s) {
    var schritte = K().aufgaben.map(function (a) { return a.id; }).concat(['darst', 'erg']);
    var i = liste.indexOf(s), j = schritte.indexOf(S.ui.schritt), t;
    if (S.einst.modus === 'aufgabe') t = i < liste.length - 1 ? 'Weiter: nächste Arbeit, gleiche Aufgabe' : 'Weiter: Aufgabe abgeschlossen, nächster Schritt';
    else t = 'Weiter: ' + (schritte[j + 1] === 'darst' ? 'Darstellungsleistung' : schritte[j + 1] === 'erg' ? 'Ergebnis' : 'Aufgabe ' + (j + 2));
    return '<button class="btn weiter" data-act="weiter">' + t + '</button>';
  }

  function vAufgabe(s, b, a) {
    var op = RN_OPERATOREN[a.operator] || { afb: '–', text: '' };
    var text = (s.antworten || {})[a.id] || '';
    var fk = a.kriterien.filter(function (k) { return k.id === S.ui.fokus; })[0];
    var fokusSaetze = fk ? belege(text, fk.stichworte) : [];
    var hint = operatorHinweis(a, text);
    var h = '<section class="card"><div class="aufgkopf"><span class="badge">AFB ' + op.afb + '</span><span class="op">' + esc(a.operator) + '</span><span class="pts">' + pAufgabe(b, a) + ' / ' + maxAufgabe(a) + '</span></div>';
    h += '<p class="aufgtext">' + a.nr + '. ' + esc(a.text) + '</p><p class="sub">Operator „' + esc(a.operator) + '“: ' + esc(op.text) + '</p>';
    if (K().material) h += '<details class="material"><summary>Material anzeigen</summary><p>' + esc(K().material) + '</p></details>';
    h += '</section>';
    h += '<section class="card"><div class="zeile">' + seg('ansicht', S.ui.ansicht, [['original', 'Original'], ['transkript', 'Transkript']]) + '</div>';
    if (S.ui.ansicht === 'original') h += '<div class="hand">' + esc(text) + '</div><p class="sub">Demo: Handschrift nachgestellt. Im Pilot steht hier der Scan.</p>';
    else h += '<div class="text">' + markiere(text, s.unsicher, fokusSaetze) + '</div><p class="sub"><span class="unsicher">unsicher</span> erkannt · <mark class="beleg">Belegstelle</mark> zum gewählten Kriterium</p>';
    if (hint) h += '<p class="hinweis ' + hint.art + '">' + esc(hint.text) + '</p>';
    h += '</section>';
    h += '<h3 class="abschnitt">Kriterien – ' + esc(stamm()) + '</h3>';
    a.kriterien.forEach(function (k) { h += vKrit(s, b, k, text); });
    return h;
  }

  function vKrit(s, b, k, text) {
    var e = b.krit[k.id], bl = belege(text, k.stichworte);
    var zeig = !S.einst.blind || e || S.ui.offen[s.id + k.id];
    var h = '<section class="card krit' + (S.ui.fokus === k.id ? ' fokus' : '') + '"><div class="kritkopf"><p>' + esc(k.text) + '</p><span class="max">' + (e ? e.p : '–') + ' / ' + k.max + '</span></div>';
    if (k.erwartung && k.erwartung.length) h += '<details class="erw" open><summary>Erwartung (etwa)</summary><ul>' + k.erwartung.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
    if (!k.zusatz) {
      if (zeig) {
        h += '<button class="link" data-act="fokus" data-v="' + k.id + '">' + (bl.length ? bl.length + ' Belegstelle' + (bl.length > 1 ? 'n' : '') + ' im Text zeigen' : 'Keine Belegstelle gefunden') + '</button>';
        if (S.ui.fokus === k.id && bl.length) h += '<ul class="belege">' + bl.map(function (x) { return '<li>„' + esc(x) + '“</li>'; }).join('') + '</ul>';
      } else h += '<button class="link" data-act="aufdecken" data-v="' + k.id + '">Erst selbst urteilen · Belegstellen aufdecken</button>';
    } else h += '<p class="sub">Offenes Kriterium für eigenständige, aufgabenbezogene Leistungen.</p>';
    h += '<div class="wahl">' + [['ja', 'erfüllt'], ['teil', 'teilweise'], ['nein', 'nicht']].map(function (o) {
      return '<button data-act="status" data-k="' + k.id + '" data-v="' + o[0] + '" aria-pressed="' + (!!e && e.s === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</div>';
    if (e) h += '<div class="stepper"><button data-act="pkt" data-k="' + k.id + '" data-v="-1" aria-label="Punkt weniger">−</button><span>' + e.p + ' Punkte</span><button data-act="pkt" data-k="' + k.id + '" data-v="1" aria-label="Punkt mehr">+</button></div>';
    return h + '</section>';
  }

  function vDarst(s, b) {
    var h = '<section class="card"><div class="aufgkopf"><span class="op">Darstellungsleistung</span><span class="pts">' + pDarst(b) + ' / ' + maxDarst() + '</span></div><p class="sub">Sprachliche Fehler entweder hier oder als Abzug nach § 13 Abs. 2 APO-GOSt werten – nicht doppelt.</p></section>';
    K().darstellung.forEach(function (d) {
      var v = b.darst[d.id];
      h += '<section class="card krit"><div class="kritkopf"><p>' + esc(d.text) + '</p><span class="max">' + (v == null ? '–' : v) + ' / ' + d.max + '</span></div>';
      h += '<div class="stepper"><button data-act="dpkt" data-k="' + d.id + '" data-v="-1" aria-label="Punkt weniger">−</button><span>' + (v == null ? 'noch offen' : v + ' Punkte') + '</span><button data-act="dpkt" data-k="' + d.id + '" data-v="1" aria-label="Punkt mehr">+</button></div></section>';
    });
    return h;
  }

  function vErgebnis(s, b) {
    var mi = maxInhalt(), md = maxDarst(), pi = pInhalt(b), pd = pDarst(b);
    var roh = notenpunkte(pi + pd, mi + md), np = endNP(b);
    var offen = gesamtKriterien() - bewertetAnzahl(b);
    var h = '<section class="card"><h2>Ergebnis ' + esc(s.kuerzel) + '</h2>';
    if (offen > 0) h += '<p class="hinweis info">Noch ' + offen + ' Kriterien ohne Entscheidung.</p>';
    h += '<table class="tab"><tr><td>Inhaltliche Leistung</td><td>' + pi + ' / ' + mi + '</td></tr>';
    K().aufgaben.forEach(function (a) { h += '<tr class="klein"><td>Aufgabe ' + a.nr + '</td><td>' + pAufgabe(b, a) + ' / ' + maxAufgabe(a) + '</td></tr>'; });
    h += '<tr><td>Darstellungsleistung</td><td>' + pd + ' / ' + md + '</td></tr><tr class="summe"><td>Gesamt</td><td>' + (pi + pd) + ' / ' + (mi + md) + '</td></tr>';
    h += '<tr><td>Notenpunkte laut Tabelle</td><td>' + roh + '</td></tr></table>';
    h += '<label class="feld">Sprachliche Richtigkeit (§ 13 Abs. 2 APO-GOSt)<select data-act="abzug">' + abzugOptionen().map(function (o) { return '<option value="' + o[0] + '"' + (+b.abzug === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
    h += '<div class="note"><span class="np">' + np + '</span><span>Notenpunkte<br><b>' + NOTEN[np] + '</b></span></div>';
    h += '<p class="sub">Die Umrechnung folgt fest der Tabelle. Die Note setzt du – Randnotiz schlägt keine Punkte vor.</p></section>';
    h += '<section class="card"><h2>Gutachten</h2><button class="btn sek" data-act="gutachten">Entwurf aus meinen Entscheidungen erzeugen</button>';
    h += '<textarea data-act="gtext" rows="12" placeholder="Hier erscheint der Entwurf. Du kannst ihn frei bearbeiten.">' + esc(b.gutachten) + '</textarea>';
    h += '<button class="btn sek" data-act="kopieren">Gutachten kopieren</button>';
    h += '<button class="btn" data-act="fertig">' + (b.fertig ? 'Als „in Arbeit“ markieren' : 'Korrektur abschließen') + '</button></section>';
    return h;
  }

  function vKurs() {
    var k = K(), l = k.schueler, mi = maxInhalt(), md = maxDarst();
    var h = '<section class="card"><h2>' + esc(k.titel) + '</h2><p class="sub">' + esc(k.kurs + ' · ' + k.kursart + ' · ' + k.regelwerk) + (k.demo ? ' · Beispielklausur (erfunden)' : '') + '</p>';
    h += '<table class="tab kurs"><tr><th>Kürzel</th><th>Inhalt</th><th>Darst.</th><th>NP</th><th></th></tr>';
    var nps = [];
    l.forEach(function (s) {
      var b = bew(s.id), n = bewertetAnzahl(b), np = endNP(b);
      if (b.fertig) nps.push(np);
      h += '<tr data-act="oeffne" data-v="' + s.id + '"><td><b>' + esc(s.kuerzel) + '</b></td><td>' + pInhalt(b) + '/' + mi + '</td><td>' + pDarst(b) + '/' + md + '</td><td>' + (n ? np : '–') + '</td><td class="st">' + (b.fertig ? 'fertig' : n ? 'in Arbeit' : 'offen') + '</td></tr>';
    });
    h += '</table>';
    if (nps.length) h += '<p class="sub">Durchschnitt der abgeschlossenen: ' + (nps.reduce(function (a, c) { return a + c; }, 0) / nps.length).toFixed(1).replace('.', ',') + ' Notenpunkte (' + nps.length + ' von ' + l.length + ')</p>';
    h += '</section>';
    h += '<section class="card"><h2>Kriterien im Kursvergleich</h2><p class="sub">Anteil der erreichten Punkte je Kriterium. Hilft, unklare Aufgaben oder Lücken im Unterricht zu erkennen.</p><div class="heat"><table><tr><th></th>' + l.map(function (s) { return '<th>' + esc(s.kuerzel) + '</th>'; }).join('') + '<th>Ø</th></tr>';
    var schwach = [];
    alleKrit().forEach(function (x) {
      var werte = [];
      h += '<tr><td class="kn" title="' + esc(x.k.text) + '">A' + x.a.nr + ' · ' + esc(x.k.text.slice(0, 34)) + (x.k.text.length > 34 ? '…' : '') + '</td>';
      l.forEach(function (s) {
        var e = bew(s.id).krit[x.k.id];
        if (!e) { h += '<td class="leer">·</td>'; return; }
        var q = e.p / x.k.max; werte.push(q);
        h += '<td style="--q:' + q.toFixed(2) + '">' + e.p + '</td>';
      });
      var avg = werte.length ? werte.reduce(function (a, c) { return a + c; }, 0) / werte.length : null;
      if (avg != null && werte.length >= 2 && avg < 0.4 && !x.k.zusatz) schwach.push('A' + x.a.nr + ': ' + x.k.text);
      h += '<td class="avg">' + (avg == null ? '–' : Math.round(avg * 100) + ' %') + '</td></tr>';
    });
    h += '</table></div>';
    if (schwach.length) h += '<p class="hinweis warn">Im Kurs schwach erfüllt (unter 40 %): ' + schwach.map(esc).join(' · ') + '</p>';
    h += '<button class="btn sek" data-act="csv">Noten als CSV exportieren</button></section>';
    return h;
  }

  function vMatrix() {
    var k = K(), mi = maxInhalt(), md = maxDarst();
    var h = '<section class="card"><h2>Klausur</h2>';
    h += '<label class="feld">Thema<input data-m="titel" value="' + esc(k.titel) + '"></label>';
    h += '<div class="zwei"><label class="feld">Stufe<select data-m="kurs">' + ['EF', 'Q1', 'Q2'].map(function (x) { return '<option' + (k.kurs === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>';
    h += '<label class="feld">Kursart<select data-m="kursart">' + ['GK', 'LK'].map(function (x) { return '<option' + (k.kursart === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label></div>';
    h += '<label class="feld">Formulierung der Kriterien<select data-m="stamm">' + ['Der Prüfling', 'Die Schülerin, der Schüler'].map(function (x) { return '<option' + ((k.stamm || 'Der Prüfling') === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>';
    var gTxt = grenzen().join(', '), gName = Object.keys(SCHLUESSEL).filter(function (n) { return SCHLUESSEL[n].join(', ') === gTxt; })[0] || 'eigener';
    h += '<label class="feld">Notenschlüssel<select data-m="schluesselwahl">' + Object.keys(SCHLUESSEL).concat(['eigener']).map(function (n) { return '<option' + (n === gName ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>';
    h += '<label class="feld">Untergrenzen in % für 15 … 1 Notenpunkt<input data-m="schluessel" value="' + gTxt + '" inputmode="decimal"><small>Bei 100 Punkten entspricht % den Punkten. Eure Fachkonferenz legt den Schlüssel fest.</small></label>';
    h += '<label class="feld">Lehrplan<select data-m="regelwerk">' + ['KLP 2013', 'KLP 2026'].map(function (x) { return '<option' + (k.regelwerk === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>';
    h += '<label class="feld">Material<textarea data-m="material" rows="4">' + esc(k.material) + '</textarea></label>';
    h += '<p class="summenzeile">Inhalt ' + mi + ' + Darstellung ' + md + ' = <b>' + (mi + md) + '</b> Punkte' + (mi + md !== 100 ? ' <span class="warn">(Abiturformat: 100)</span>' : '') + '</p></section>';
    k.aufgaben.forEach(function (a, ai) {
      h += '<section class="card"><div class="aufgkopf"><span class="op">Aufgabe ' + a.nr + '</span><span class="pts">' + maxAufgabe(a) + ' P.</span></div>';
      h += '<label class="feld">Operator<select data-a="' + ai + '" data-f="operator">' + Object.keys(RN_OPERATOREN).map(function (o) { return '<option value="' + esc(o) + '"' + (a.operator === o ? ' selected' : '') + '>' + esc(o) + ' (AFB ' + RN_OPERATOREN[o].afb + ')</option>'; }).join('') + '</select></label>';
        h += '<label class="feld">Aufgabenstellung<textarea data-a="' + ai + '" data-f="text" rows="2">' + esc(a.text) + '</textarea></label>';
      a.kriterien.forEach(function (c, ci) {
        h += '<div class="mkrit"><label class="feld">' + esc(stamm()) + '<textarea data-a="' + ai + '" data-c="' + ci + '" data-f="text" rows="2">' + esc(c.text) + '</textarea></label>';
        h += '<div class="zwei"><label class="feld">Max. Punkte<input type="number" min="0" max="40" inputmode="numeric" data-a="' + ai + '" data-c="' + ci + '" data-f="max" value="' + c.max + '"></label>';
        h += '<label class="feld">Stichworte für Belegstellen<input data-a="' + ai + '" data-c="' + ci + '" data-f="stichworte" value="' + esc((c.stichworte || []).join(', ')) + '" placeholder="kommagetrennt"></label></div>';
        h += '<label class="feld">Erwartung (etwa …), eine Zeile je Punkt<textarea data-a="' + ai + '" data-c="' + ci + '" data-f="erwartung" rows="3">' + esc((c.erwartung || []).join('\n')) + '</textarea></label>';
        h += '<button class="link rot" data-act="kritweg" data-a="' + ai + '" data-c="' + ci + '">Kriterium entfernen</button></div>';
      });
      h += '<button class="btn sek" data-act="kritneu" data-a="' + ai + '">+ Kriterium</button></section>';
    });
    h += '<section class="card"><div class="aufgkopf"><span class="op">Darstellungsleistung</span><span class="pts">' + md + ' P.</span></div>';
    k.darstellung.forEach(function (d, di) {
      h += '<div class="mkrit"><label class="feld">' + esc(stamm()) + '<input data-d="' + di + '" data-f="text" value="' + esc(d.text) + '"></label><label class="feld kurzfeld">Max.<input type="number" min="0" max="20" inputmode="numeric" data-d="' + di + '" data-f="max" value="' + d.max + '"></label></div>';
    });
    h += '</section>';
    h += '<section class="card"><h2>Schülerarbeiten</h2><p class="sub">Nur Kürzel, keine Namen. Im Klickdummy fügst du den Text je Aufgabe ein; im Pilot kommt er aus dem Scan.</p>';
    k.schueler.forEach(function (s) { h += '<div class="zeile"><b>' + esc(s.kuerzel) + '</b><button class="link rot" data-act="sweg" data-v="' + s.id + '">entfernen</button></div>'; });
    h += '<label class="feld">Neues Kürzel<input id="nk" placeholder="z. B. S04" maxlength="8"></label>';
    k.aufgaben.forEach(function (a) { h += '<label class="feld">Text zu Aufgabe ' + a.nr + '<textarea id="nt-' + a.id + '" rows="3"></textarea></label>'; });
    h += '<button class="btn" data-act="sneu">Schülerarbeit hinzufügen</button></section>';
    return h;
  }

  function vMehr() {
    var e = S.einst;
    var h = '<section class="card"><h2>Korrigieren</h2>';
    h += '<label class="schalter"><span>Erst selbst urteilen<br><small>Belegstellen bleiben verdeckt, bis du sie aufdeckst oder entschieden hast.</small></span><input type="checkbox" data-e="blind"' + (e.blind ? ' checked' : '') + '></label>';
    h += '<label class="schalter"><span>Kürzel ausblenden beim Korrigieren nach Aufgabe<br><small>Dann steht dort nur „Nr. 1, 2, 3 …“ – du weißt nicht, wessen Arbeit du liest.</small></span><input type="checkbox" data-e="anonym"' + (e.anonym !== false ? ' checked' : '') + '></label>';
    h += '<label class="schalter"><span>Reihenfolge mischen<br><small>Gegen Reihenfolgeeffekte im Stapel.</small></span><input type="checkbox" data-e="mischen"' + (e.mischen ? ' checked' : '') + '></label>';
    h += '<label class="feld">Anrede im Gutachten<select data-e="anrede"><option' + (e.anrede === 'Sie' ? ' selected' : '') + '>Sie</option><option' + (e.anrede === 'du' ? ' selected' : '') + '>du</option></select></label></section>';
    h += '<section class="card"><h2>Daten</h2><p class="sub">Alles bleibt auf diesem Gerät. Nichts wird übertragen.</p>';
    h += '<button class="btn sek" data-act="export">Sicherung exportieren (JSON)</button>';
    h += '<label class="btn sek dateiknopf">Sicherung einlesen<input type="file" accept="application/json,.json" data-act="import" hidden></label>';
    h += '<button class="btn sek" data-act="beispiel">Beispielklausur neu laden</button>';
    h += '<button class="btn sek rot" data-act="leer">Neue leere Klausur</button></section>';
    h += '<section class="card"><h2>Über diesen Klickdummy</h2><p>Randnotiz Stufe 0 zeigt den Ablauf mit einer <b>erfundenen</b> Beispielklausur. Es arbeitet noch <b>keine KI</b>: Belegstellen findet eine Stichwortsuche nach deinen Stichworten, Handschrift ist nachgestellt.</p><p>Die Punkte setzt immer du. Randnotiz rechnet nur nach der festen Notentabelle um und baut aus deinen Entscheidungen einen Gutachten-Entwurf.</p><a class="btn" href="../feedback/">Feedback geben</a></section>';
    return h;
  }

  /* ---------- Aktionen ---------- */
  function setzeStatus(k, v) {
    var b = bew(S.ui.sid), c = findeKrit(k);
    var p = v === 'ja' ? c.max : v === 'teil' ? Math.round(c.max / 2) : 0;
    if (c.zusatz && v === 'teil') p = 1;
    b.krit[k] = { s: v, p: p };
    b.fertig = false;
  }
  function findeKrit(id) { return alleKrit().filter(function (x) { return x.k.id === id; })[0].k; }
  function toast(t) { var el = document.getElementById('toast'); el.textContent = t; el.classList.add('an'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('an'); }, 1800); }
  function download(name, text, typ) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: typ })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-act],[data-tab]'); if (!t) return;
    if (t.dataset.tab) { S.ui.tab = t.dataset.tab; window.scrollTo(0, 0); return render(); }
    var act = t.dataset.act, v = t.dataset.v, b;
    switch (act) {
      case 'sid': S.ui.sid = v; S.ui.fokus = null; break;
      case 'modus': S.einst.modus = v; S.ui.fokus = null; if (v === 'aufgabe' && S.ui.schritt === 'erg') S.ui.schritt = K().aufgaben[0].id; break;
      case 'weiter': (function () {
        var l = reihenfolge(), sx = schueler(S.ui.sid), i = l.indexOf(sx);
        var sch = K().aufgaben.map(function (a) { return a.id; }).concat(['darst', 'erg']), j = sch.indexOf(S.ui.schritt);
        if (S.einst.modus === 'aufgabe') { if (i < l.length - 1) S.ui.sid = l[i + 1].id; else { S.ui.sid = l[0].id; S.ui.schritt = sch[j + 1]; } }
        else S.ui.schritt = sch[j + 1];
        S.ui.fokus = null; window.scrollTo(0, 0);
      })(); break;
      case 'schritt': S.ui.schritt = v; S.ui.fokus = null; window.scrollTo(0, 0); break;
      case 'ansicht': S.ui.ansicht = v; break;
      case 'fokus': S.ui.fokus = S.ui.fokus === v ? null : v; S.ui.ansicht = 'transkript'; break;
      case 'aufdecken': S.ui.offen[S.ui.sid + v] = true; S.ui.fokus = v; S.ui.ansicht = 'transkript'; break;
      case 'status': setzeStatus(t.dataset.k, v); break;
      case 'pkt': b = bew(S.ui.sid); var e = b.krit[t.dataset.k], c = findeKrit(t.dataset.k);
        e.p = Math.max(0, Math.min(c.max, e.p + (+v))); e.s = e.p === c.max ? 'ja' : e.p === 0 ? 'nein' : 'teil'; b.fertig = false; break;
      case 'dpkt': b = bew(S.ui.sid); var d = K().darstellung.filter(function (x) { return x.id === t.dataset.k; })[0];
        var cur = b.darst[d.id];
        b.darst[d.id] = cur == null ? (+v > 0 ? Math.min(1, d.max) : 0) : Math.max(0, Math.min(d.max, cur + (+v)));
        b.fertig = false; break;
      case 'gutachten': b = bew(S.ui.sid); b.gutachten = gutachten(schueler(S.ui.sid), b); toast('Entwurf erzeugt'); break;
      case 'kopieren': b = bew(S.ui.sid); (navigator.clipboard ? navigator.clipboard.writeText(b.gutachten || '') : Promise.reject()).then(function () { toast('Kopiert'); }, function () { toast('Bitte im Textfeld markieren und kopieren'); }); return;
      case 'fertig': b = bew(S.ui.sid); b.fertig = !b.fertig; toast(b.fertig ? 'Abgeschlossen' : 'Wieder in Arbeit'); break;
      case 'oeffne': S.ui.sid = v; S.ui.tab = 'korrektur'; S.ui.schritt = 'erg'; break;
      case 'csv':
        var rows = [['Kuerzel', 'Inhalt', 'Darstellung', 'Gesamt', 'Notenpunkte', 'Status']];
        K().schueler.forEach(function (s) { var bb = bew(s.id); rows.push([s.kuerzel, pInhalt(bb), pDarst(bb), pInhalt(bb) + pDarst(bb), endNP(bb), bb.fertig ? 'fertig' : 'offen']); });
        download('randnotiz-noten.csv', '﻿' + rows.map(function (r) { return r.join(';'); }).join('\n'), 'text/csv'); return;
      case 'kritneu': K().aufgaben[+t.dataset.a].kriterien.push({ id: uid('k'), text: 'neues Kriterium.', max: 2, stichworte: [] }); break;
      case 'kritweg': if (!confirm('Kriterium entfernen? Vergebene Punkte dafür gehen verloren.')) return; K().aufgaben[+t.dataset.a].kriterien.splice(+t.dataset.c, 1); break;
      case 'sweg': if (!confirm('Schülerarbeit und Bewertung entfernen?')) return; K().schueler = K().schueler.filter(function (s) { return s.id !== v; }); delete S.bew[v]; break;
      case 'sneu':
        var kz = (document.getElementById('nk').value || '').trim();
        if (!kz) { toast('Bitte ein Kürzel eingeben'); return; }
        var ant = {}; K().aufgaben.forEach(function (a) { ant[a.id] = document.getElementById('nt-' + a.id).value.trim(); });
        var ns = { id: uid('s'), kuerzel: kz, unsicher: [], antworten: ant }; K().schueler.push(ns); S.ui.sid = ns.id; toast(kz + ' hinzugefügt'); break;
      case 'export': download('randnotiz-sicherung.json', JSON.stringify(S, null, 1), 'application/json'); return;
      case 'beispiel': if (!confirm('Beispielklausur neu laden? Deine bisherigen Eingaben werden ersetzt.')) return; S = neu(); toast('Beispiel geladen'); break;
      case 'leer': if (!confirm('Neue leere Klausur anlegen? Die aktuelle wird ersetzt – vorher sichern.')) return;
        var nk = rnBeispielKlausur(); nk.id = uid('k'); nk.demo = false; nk.titel = 'Neue Klausur'; nk.material = ''; nk.schueler = [];
        nk.aufgaben.forEach(function (a) { a.text = ''; a.kriterien = a.kriterien.filter(function (c) { return c.zusatz; }); });
        S.klausur = nk; S.bew = {}; S.ui.tab = 'matrix'; break;
      default: return;
    }
    render();
  });

  document.addEventListener('change', function (ev) {
    var t = ev.target, k = K();
    if (t.dataset.act === 'abzug') { bew(S.ui.sid).abzug = +t.value; return render(); }
    if (t.dataset.act === 'import') {
      var f = t.files[0]; if (!f) return;
      f.text().then(function (txt) {
        try { var d = JSON.parse(txt); if (!d || d.version !== 1 || !d.klausur) throw 0; S = d; render(); toast('Sicherung eingelesen'); }
        catch (e) { toast('Datei nicht erkannt'); }
      }); return;
    }
    if (t.dataset.e) { S.einst[t.dataset.e] = t.type === 'checkbox' ? t.checked : t.value; return render(); }
    if (t.dataset.m === 'schluesselwahl') { if (SCHLUESSEL[t.value]) k.schluessel = SCHLUESSEL[t.value].slice(); return render(); }
    if (t.dataset.m === 'schluessel') {
      var g = t.value.split(/[,;\s]+/).map(Number).filter(function (x) { return !isNaN(x) && x > 0; });
      var ok = g.length === 15 && g.every(function (x, i) { return i === 0 || x < g[i - 1]; });
      if (ok) { k.schluessel = g; toast('Notenschlüssel übernommen'); } else toast('Bitte 15 absteigende Werte eingeben');
      return render();
    }
    if (t.dataset.m) { k[t.dataset.m] = t.value; if (t.dataset.m === 'kurs') Object.keys(S.bew).forEach(function (sid) { S.bew[sid].abzug = 0; }); return render(); }
    if (t.dataset.d != null) { var d = k.darstellung[+t.dataset.d]; d[t.dataset.f] = t.dataset.f === 'max' ? Math.max(0, +t.value || 0) : t.value; return render(); }
    if (t.dataset.a != null) {
      var a = k.aufgaben[+t.dataset.a];
      if (t.dataset.c != null) {
        var c = a.kriterien[+t.dataset.c], f2 = t.dataset.f;
        if (f2 === 'max') { c.max = Math.max(0, +t.value || 0); Object.keys(S.bew).forEach(function (sid) { var e = S.bew[sid].krit[c.id]; if (e && e.p > c.max) e.p = c.max; }); }
        else if (f2 === 'erwartung') c.erwartung = t.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        else if (f2 === 'stichworte') c.stichworte = t.value.split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
        else c.text = t.value;
      } else a[t.dataset.f] = t.value;
      return render();
    }
  });
  document.addEventListener('input', function (ev) {
    if (ev.target.dataset.act === 'gtext') { bew(S.ui.sid).gutachten = ev.target.value; speichern(); }
  });

  S = laden();
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
