/* Kegler – Rechenkern. Reine Funktionen über den Datenstand S, ohne Oberfläche und ohne DOM.
   Vorlage für das Swift-Paket KeglerKern (Stufe 3). Datenmodell: ../DATENMODELL.md
   Alle Beträge in Cent (Ganzzahl). */
(function (root) {
  'use strict';

  var FORMAT = 'kegler';
  var VERSION = 2;

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var tagVon = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };

  /* ---------- Beträge ---------- */
  // „1,50“, „1.50“, „2“, „1.234,50“ → Cent; ungültig → NaN
  function centAus(s) {
    s = String(s).trim().replace(/\s|€/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return NaN;
    return Math.round(parseFloat(s) * 100);
  }
  function centText(c) { return (c / 100).toFixed(2).replace('.', ','); }

  /* ---------- Datenmodell ---------- */
  function standard() {
    return {
      format: FORMAT,
      version: VERSION,
      settings: {
        club: 'Kegler',
        beitrag: 4000,
        periode: 'monat', // 'monat' | 'abend'
        theme: 'auto',
        farbe: 'kugel',   // 'kugel' | 'halle' (seit 1.0)
        sekunden: 35,     // Sekunden je Wurf im Abendplaner (seit 1.0)
        wach: true,
        strafen: [
          { id: 'pudel', name: 'Pudel', cent: 20 },
          { id: 'kette', name: 'Kette', cent: 20 },
          { id: 'bande', name: 'Bande', cent: 20 },
          { id: 'stinner', name: 'Stinner', cent: 20 },
          { id: 'kranz', name: 'Kranz geworfen', cent: 20 },
          { id: 'alle9', name: 'Alle 9 geworfen', cent: 20 },
          { id: 'verloren', name: 'Spiel verloren', cent: 50, gross: true }
        ],
        spiele: [{ id: 'bingo', name: 'Bingo' }, { id: 'teamkegeln', name: 'Teamkegeln' }]
      },
      members: [],   // {id, name, aktiv, angelegt}
      abende: [],    // {id, datum, anwesend:[mid], holz:{mid:n}, zu:ts|null, angelegt}
      buchungen: [], // {id, art:'strafe'|'spiel'|'beitrag'|'zahlung', mid, aid, datum, key, text, cent, ts}
      koenige: {},   // 'JJJJ-MM' -> mid (bestätigter Kegelkönig)
      // Seit 1.0, in Sicherungen nur Zusatz (ältere Fassungen und die iPhone-App übergehen es):
      berichte: [],     // Clubchronik: {id, spielID, name, aid, datum, ende, koenig, werte:[{mid, platz, holz, wuerfe, pudel, kraenze, alleNeune}]}
      eigeneSpiele: []  // vom Club angelegte Spiele, Aufbau wie in daten.js
    };
  }
  function spielId(name) { return 'sp-' + String(name).toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, ''); }
  var zahl = function (x) { return typeof x === 'number' && isFinite(x); };
  // Fremde oder beschädigte Zusatzdaten dürfen die Kasse nie aufhalten; sie werden einzeln übergangen.
  function berichtOk(b) {
    return !!b && typeof b.spielID === 'string' && typeof b.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.datum) && Array.isArray(b.werte) &&
      b.werte.every(function (w) { return w && typeof w.mid === 'string' && ['platz', 'holz', 'wuerfe', 'pudel', 'kraenze', 'alleNeune'].every(function (k) { return zahl(w[k]); }); });
  }
  function spielOk(s) {
    return !!s && typeof s.id === 'string' && typeof s.name === 'string' && ['gruppe', 'einzel', 'koenig', 'klassiker'].indexOf(s.art) >= 0 &&
      ['leicht', 'mittel', 'schwer'].indexOf(s.schwierigkeit) >= 0 && Array.isArray(s.kegler) && s.kegler.length === 2 && s.kegler.every(zahl) &&
      zahl(s.wuerfeJeKegler) && zahl(s.erklaerMinuten) && zahl(s.lampen) && Array.isArray(s.regeln) && Array.isArray(s.varianten);
  }
  // Bringt jeden gespeicherten oder importierten Stand (auch Version 1) auf das aktuelle Modell.
  function normalisieren(S) {
    if (!S || !S.settings) S = standard();
    var d = standard();
    S.settings = Object.assign({}, d.settings, S.settings);
    if (S.settings.wach == null) S.settings.wach = true;
    S.settings.spiele = (S.settings.spiele || []).map(function (s) { return typeof s === 'string' ? { id: spielId(s), name: s } : s; });
    ['members', 'abende', 'buchungen', 'berichte', 'eigeneSpiele'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; });
    if (!S.koenige || typeof S.koenige !== 'object') S.koenige = {};
    S.members.forEach(function (m) { if (m.aktiv == null) m.aktiv = true; if (!m.angelegt) m.angelegt = 0; });
    S.abende.forEach(function (a) {
      if (!Array.isArray(a.anwesend)) a.anwesend = [];
      if (!a.holz || typeof a.holz !== 'object') a.holz = {};
      if (a.zu === undefined) a.zu = null;
      if (!a.angelegt) a.angelegt = Date.parse(a.datum + 'T19:00:00') || 0;
    });
    S.berichte = S.berichte.filter(berichtOk);
    S.eigeneSpiele = S.eigeneSpiele.filter(spielOk);
    if (S.settings.farbe !== 'halle') S.settings.farbe = 'kugel';
    if (!(S.settings.sekunden >= 15 && S.settings.sekunden <= 90)) S.settings.sekunden = 35;
    S.format = FORMAT; S.version = VERSION;
    return S;
  }

  /* ---------- Summen ---------- */
  // offen = fällig − bezahlt; Zahlungen sind die einzige Art, die nicht fällig ist.
  function summe(S, filter) {
    var r = { soll: 0, bezahlt: 0 };
    S.buchungen.forEach(function (b) { if (!filter || filter(b)) { if (b.art === 'zahlung') r.bezahlt += b.cent; else r.soll += b.cent; } });
    r.offen = r.soll - r.bezahlt;
    return r;
  }
  function anzahl(S, mid, key, filter) {
    return S.buchungen.filter(function (b) { return b.art === 'strafe' && b.key === key && (!mid || b.mid === mid) && (!filter || filter(b)); }).length;
  }
  // Anwesende ohne Abendbeitrag (nur bei Beitrag „pro Abend“ relevant)
  function beitragFehlt(S, a) {
    var schon = S.buchungen.filter(function (b) { return b.art === 'beitrag' && b.aid === a.id; }).map(function (b) { return b.mid; });
    return a.anwesend.filter(function (id) { return S.members.some(function (m) { return m.id === id; }) && schon.indexOf(id) < 0; });
  }

  /* ---------- Ranglisten und Titel ---------- */
  function pudelRang(S, filter) {
    var r = {};
    S.buchungen.forEach(function (b) { if (b.art === 'strafe' && b.key === 'pudel' && (!filter || filter(b))) r[b.mid] = (r[b.mid] || 0) + 1; });
    return Object.keys(r).map(function (id) { return { id: id, n: r[id] }; }).sort(function (a, b) { return b.n - a.n; });
  }
  function koenigRang(S) {
    var r = {}, mon = {};
    Object.keys(S.koenige).forEach(function (m) { var id = S.koenige[m]; if (!id) return; r[id] = (r[id] || 0) + 1; (mon[id] = mon[id] || []).push(m); });
    return Object.keys(r).map(function (id) { return { id: id, n: r[id], monate: mon[id].sort() }; })
      .sort(function (a, b) { return b.n - a.n || (a.monate[a.monate.length - 1] < b.monate[b.monate.length - 1] ? 1 : -1); });
  }
  function monateMitDaten(S) {
    var m = {};
    S.buchungen.forEach(function (b) { if (b.datum) m[b.datum.slice(0, 7)] = 1; });
    S.abende.forEach(function (a) { m[a.datum.slice(0, 7)] = 1; });
    return Object.keys(m).sort();
  }
  // Pudelkönig des Monats: meiste Pudel, bei Gleichstand mehrere
  function pudelKoenigMonat(S, mon) {
    var r = pudelRang(S, function (b) { return b.datum && b.datum.slice(0, 7) === mon; });
    if (!r.length) return null;
    return { ids: r.filter(function (x) { return x.n === r[0].n; }).map(function (x) { return x.id; }), n: r[0].n };
  }
  // Pudelkönig-Titel zählen nur für abgelaufene Monate
  function pudelTitel(S, mid, jetztMonat) {
    return monateMitDaten(S).filter(function (mon) { var p = mon < jetztMonat && pudelKoenigMonat(S, mon); return p && p.ids.indexOf(mid) >= 0; });
  }
  // Vorschlag Kegelkönig: meiste Holz im Schnitt; ohne Ergebnisse wenigste Strafen je Abend.
  // Ergebnis {mid, regel:'holz'|'strafen', wert, abende} – der Kassenwart bestätigt.
  function koenigVorschlag(S, mon) {
    var ab = S.abende.filter(function (a) { return a.datum.slice(0, 7) === mon; });
    if (!ab.length) return null;
    // Gäste (seit 1.0) werden nicht Kegelkönig.
    var ist = function (id) { return S.members.some(function (m) { return m.id === id && !m.gast; }); };
    var holz = {}, nh = {}, da = {}, st = {};
    ab.forEach(function (a) {
      a.anwesend.filter(ist).forEach(function (id) {
        da[id] = (da[id] || 0) + 1;
        if (a.holz[id] > 0) { holz[id] = (holz[id] || 0) + a.holz[id]; nh[id] = (nh[id] || 0) + 1; }
      });
    });
    var aids = ab.map(function (a) { return a.id; });
    S.buchungen.forEach(function (b) { if (b.art === 'strafe' && aids.indexOf(b.aid) >= 0) st[b.mid] = (st[b.mid] || 0) + b.cent; });
    var ids = Object.keys(da);
    if (!ids.length) return null;
    var proAbend = function (id) { return (st[id] || 0) / da[id]; };
    if (Object.keys(nh).length) {
      var schnitt = function (id) { return nh[id] ? holz[id] / nh[id] : -1; };
      ids.sort(function (x, y) { return schnitt(y) - schnitt(x) || proAbend(x) - proAbend(y); });
      return { mid: ids[0], regel: 'holz', wert: Math.round(schnitt(ids[0])), abende: nh[ids[0]] };
    }
    ids.sort(function (x, y) { return proAbend(x) - proAbend(y) || da[y] - da[x]; });
    return { mid: ids[0], regel: 'strafen', wert: Math.round(proAbend(ids[0])), abende: da[ids[0]] };
  }

  /* ---------- Zwei Geräte zusammenführen ---------- */
  // Nimmt den Stand d dazu, ohne Vorhandenes zu überschreiben. Ändert S, gibt Zählwerte zurück.
  function zusammenfuehren(S, d) {
    d = normalisieren(JSON.parse(JSON.stringify(d)));
    var n = { buchungen: 0, kegler: 0, abende: 0, koenige: 0, konflikte: 0, berichte: 0 }, mmap = {}, amap = {};
    var mitglied = function (id) { return S.members.find(function (m) { return m.id === id; }); };
    d.members.forEach(function (m) {
      if (mitglied(m.id)) { mmap[m.id] = m.id; return; }
      var gleich = S.members.find(function (x) { return x.name.trim().toLowerCase() === String(m.name).trim().toLowerCase(); });
      if (gleich) mmap[m.id] = gleich.id;
      else { S.members.push({ id: m.id, name: m.name, aktiv: m.aktiv !== false, angelegt: m.angelegt || 0 }); if (m.gast) S.members[S.members.length - 1].gast = true; mmap[m.id] = m.id; n.kegler++; }
    });
    var mm = function (id) { return mmap[id] || id; };
    d.abende.forEach(function (a) {
      var hier = S.abende.find(function (x) { return x.id === a.id; }) || S.abende.find(function (x) { return x.datum === a.datum; });
      if (!hier) { hier = { id: a.id, datum: a.datum, anwesend: [], holz: {}, zu: a.zu || null, angelegt: a.angelegt || 0 }; S.abende.push(hier); n.abende++; }
      amap[a.id] = hier.id;
      a.anwesend.forEach(function (id) { if (hier.anwesend.indexOf(mm(id)) < 0) hier.anwesend.push(mm(id)); });
      Object.keys(a.holz).forEach(function (id) { if (hier.holz[mm(id)] == null) hier.holz[mm(id)] = a.holz[id]; });
      if (!hier.zu && a.zu) hier.zu = a.zu;
      if (Array.isArray(a.entschuldigt)) hier.entschuldigt = (hier.entschuldigt || []).concat(a.entschuldigt.map(mm)).filter(function (id, i, l) { return l.indexOf(id) === i && hier.anwesend.indexOf(id) < 0; });
    });
    var da = {}; S.buchungen.forEach(function (b) { da[b.id] = 1; });
    d.buchungen.forEach(function (b) {
      if (da[b.id]) return;
      var x = Object.assign({}, b, { mid: mm(b.mid), aid: b.aid ? (amap[b.aid] || b.aid) : null });
      // Beitrag nie doppelt: Monatsbeitrag je Monat, Abendbeitrag je Abend
      if (x.art === 'beitrag' && S.buchungen.some(function (y) { return y.art === 'beitrag' && y.mid === x.mid && (x.aid ? y.aid === x.aid : (!y.aid && y.key === x.key)); })) return;
      S.buchungen.push(x); da[b.id] = 1; n.buchungen++;
    });
    Object.keys(d.koenige).forEach(function (mon) {
      var id = mm(d.koenige[mon]);
      if (!S.koenige[mon]) { S.koenige[mon] = id; n.koenige++; } else if (S.koenige[mon] !== id) n.konflikte++;
    });
    var db = {}; S.berichte.forEach(function (b) { db[b.id] = 1; });
    d.berichte.forEach(function (b) {
      if (db[b.id]) return;
      S.berichte.push(Object.assign({}, b, { aid: b.aid ? (amap[b.aid] || b.aid) : null, werte: b.werte.map(function (w) { return Object.assign({}, w, { mid: mm(w.mid) }); }) }));
      db[b.id] = 1; n.berichte++;
    });
    d.eigeneSpiele.forEach(function (s) { if (!S.eigeneSpiele.some(function (x) { return x.id === s.id; })) S.eigeneSpiele.push(s); });
    d.settings.strafen.forEach(function (s) { if (!S.settings.strafen.some(function (x) { return x.id === s.id; })) S.settings.strafen.push(s); });
    d.settings.spiele.forEach(function (s) { if (!S.settings.spiele.some(function (x) { return x.name === s.name; })) S.settings.spiele.push(s); });
    return n;
  }

  /* ---------- CSV (Kassenbuch) ---------- */
  var CSVKOPF = ['Datum', 'Kegler', 'Art', 'Posten', 'Betrag', 'Abend', 'BuchungsID', 'Zeit'];
  var ART_TEXT = { strafe: 'Strafe', spiel: 'Spiel mit Betrag', beitrag: 'Beitrag', zahlung: 'Zahlung' };
  var ART_VON = { 'Strafe': 'strafe', 'Spiel mit Betrag': 'spiel', 'Geldspiel': 'spiel', 'Beitrag': 'beitrag', 'Zahlung': 'zahlung' };
  function csvFeld(s) { s = String(s == null ? '' : s); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function csvText(S) {
    var name = function (id) { var m = S.members.find(function (x) { return x.id === id; }); return m ? m.name : '(gelöscht)'; };
    var z = [CSVKOPF.join(';')];
    S.buchungen.slice().sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.ts - b.ts; }).forEach(function (b) {
      var a = b.aid ? S.abende.find(function (x) { return x.id === b.aid; }) : null;
      z.push([b.datum, name(b.mid), ART_TEXT[b.art] || b.art, b.text, (b.art === 'zahlung' ? '-' : '') + centText(b.cent), a ? a.datum : '', b.id, new Date(b.ts).toISOString()].map(csvFeld).join(';'));
    });
    return '﻿' + z.join('\r\n') + '\r\n';
  }
  function csvParse(t) {
    t = t.replace(/^﻿/, '');
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ';') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  }
  // Ergänzt Buchungen aus einer Kegler-CSV; vorhandene BuchungsIDs werden übersprungen.
  function importCSV(S, t) {
    var rows = csvParse(t);
    if (!rows.length || rows[0][0] !== 'Datum' || rows[0].indexOf('Betrag') < 0) throw new Error('Keine Kegler-CSV (Kopfzeile fehlt)');
    var k = rows[0], ix = function (n) { return k.indexOf(n); };
    var vorhanden = {}; S.buchungen.forEach(function (b) { vorhanden[b.id] = 1; });
    var n = { neu: 0, doppelt: 0, fehler: 0 };
    rows.slice(1).forEach(function (r) {
      var id = r[ix('BuchungsID')] || uid();
      if (vorhanden[id]) { n.doppelt++; return; }
      var name = (r[ix('Kegler')] || '').trim(), art = ART_VON[r[ix('Art')]], c = centAus(r[ix('Betrag')]), datum = r[ix('Datum')];
      if (!name || !art || isNaN(c) || !/^\d{4}-\d{2}-\d{2}$/.test(datum)) { n.fehler++; return; }
      var m = S.members.find(function (x) { return x.name === name; });
      if (!m) { m = { id: uid(), name: name, aktiv: true, angelegt: Date.now() }; S.members.push(m); }
      var aid = null, ad = r[ix('Abend')];
      if (ad && art !== 'zahlung' && /^\d{4}-\d{2}-\d{2}$/.test(ad)) {
        var a = S.abende.find(function (x) { return x.datum === ad; });
        if (!a) { a = { id: uid(), datum: ad, anwesend: [], holz: {}, zu: Date.parse(ad + 'T23:59:00'), angelegt: Date.now() }; S.abende.push(a); }
        if (a.anwesend.indexOf(m.id) < 0) a.anwesend.push(m.id);
        aid = a.id;
      }
      var posten = r[ix('Posten')] || ART_TEXT[art];
      var key = posten;
      if (art === 'strafe') { var s = S.settings.strafen.find(function (x) { return x.name === posten; }); key = s ? s.id : posten; }
      if (art === 'beitrag' && !aid) key = datum.slice(0, 7);
      var ts = Date.parse(r[ix('Zeit')]); if (isNaN(ts)) ts = Date.parse(datum + 'T20:00:00');
      S.buchungen.push({ id: id, art: art, mid: m.id, aid: aid, datum: datum, key: key, text: posten, cent: Math.abs(c), ts: ts });
      vorhanden[id] = 1; n.neu++;
    });
    return n;
  }
  // Prüft ein JSON-Backup (Version 1 oder 2) und bringt es auf das aktuelle Modell.
  function importJSON(t) {
    var d = JSON.parse(t);
    if (!d || typeof d !== 'object' || (d.format && d.format !== FORMAT)) throw new Error('Keine Kegler-Sicherung');
    if (d.version && d.version > VERSION) throw new Error(d.version === 3 ? 'Diese Sicherung kommt aus der iPhone-App und lässt sich hier nicht einlesen' : 'Die Sicherung stammt aus einer neueren Kegler-Version');
    if (!d.settings || !Array.isArray(d.buchungen) || !Array.isArray(d.members)) throw new Error('Keine Kegler-Sicherung');
    delete d.partie; delete d.plan; delete d.umgestellt;
    return normalisieren(d);
  }
  // Laufende Partie, Abendplan und der Merker der Umstellung gehören zum Gerät, nicht in die Sicherung.
  function exportJSON(S) {
    var d = Object.assign({}, S, { format: FORMAT, version: VERSION, exportiert: new Date().toISOString() });
    delete d.partie; delete d.plan; delete d.umgestellt;
    return JSON.stringify(d, null, 1);
  }

  root.KeglerKern = {
    FORMAT: FORMAT, VERSION: VERSION, ART_TEXT: ART_TEXT, uid: uid, tagVon: tagVon,
    centAus: centAus, centText: centText, standard: standard, normalisieren: normalisieren,
    summe: summe, anzahl: anzahl, beitragFehlt: beitragFehlt,
    pudelRang: pudelRang, koenigRang: koenigRang, monateMitDaten: monateMitDaten,
    pudelKoenigMonat: pudelKoenigMonat, pudelTitel: pudelTitel, koenigVorschlag: koenigVorschlag,
    zusammenfuehren: zusammenfuehren, csvText: csvText, csvParse: csvParse, importCSV: importCSV,
    importJSON: importJSON, exportJSON: exportJSON
  };
})(typeof window !== 'undefined' ? window : globalThis);
