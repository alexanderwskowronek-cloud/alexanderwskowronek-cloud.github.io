/* Kegler 1.0 – Spielkern: Kegelbild, Regelwerk der 13 geführten Spiele, Abendplaner, Berichte, Abzeichen.
   Ohne DOM. Regel für Regel gleich mit ios/KeglerKern/Sources/KeglerKern/Spiele/*.swift.
   Kegel als Bits: Bit 0 = Kegel 1 (vorn) … Bit 8 = Kegel 9 (hinten), 5 = König. */
(function (root) {
  'use strict';

  /* ---------- Kegelbild ---------- */
  var VOLL = 511, LEER = 0, KOENIG = 5;
  function bild(kegel) { return kegel.reduce(function (b, k) { return k >= 1 && k <= 9 ? b | 1 << (k - 1) : b; }, 0); }
  function enthaelt(b, k) { return (b & 1 << (k - 1)) !== 0; }
  function anzahl(b) { var n = 0; while (b) { n += b & 1; b >>= 1; } return n; }
  function kegel(b) { return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(function (k) { return enthaelt(b, k); }); }
  function ohne(a, b) { return a & ~b; }
  var KRANZ = ohne(VOLL, bild([KOENIG]));

  /* ---------- Wurf ---------- */
  // bild === null: nur die Zahl ist bekannt.
  function wurfBild(b, davor) {
    if (davor == null) davor = VOLL;
    var g = b & davor;
    return { holz: anzahl(g), bild: g, davor: davor };
  }
  function wurfZahl(h) {
    h = Math.min(9, Math.max(0, h));
    return { holz: h, bild: h === 9 ? VOLL : h === 0 ? LEER : null, davor: VOLL };
  }
  function istPudel(w) { return w.holz === 0; }
  function istAlleNeune(w) { return w.davor === VOLL && w.holz === 9; }
  function istKranz(w) { return w.davor === VOLL && w.bild === KRANZ; }

  /* ---------- Spielleitung ---------- */
  var HALT = { halt: true };
  var TEAMS = ['Team Ahorn', 'Team Kugel', 'Team Kranz', 'Team Lampe'];
  var summe = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
  var reihe = function (n, f) { var r = []; for (var i = 0; i < n; i++) r.push(f(i)); return r; };

  function liste(n) { return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1]; }

  // Plätze nach Wert, Gleiche teilen sich einen Platz.
  function plaetze(werte, kleinsterZuerst) {
    var g = {};
    werte.forEach(function (w, i) { (g[w] = g[w] || []).push(i); });
    return Object.keys(g).map(Number).sort(function (a, b) { return kleinsterZuerst ? a - b : b - a; }).map(function (w) { return g[w]; });
  }

  function Leitung(p) {
    this.p = p; this.i = 0; this.n = p.spieler.length;
    this.tafel = function () { return []; };
    this.zeileVon = function (s) { return s; };
    this.gestochen = false;
    this.lage = { amZug: null, steht: VOLL, auftrag: '', wahl: [], gesperrt: [], runde: 1, runden: null, stechen: [], tafel: [], protokoll: [], nurBild: false, ergebnis: null };
  }
  Leitung.prototype.name = function (s) { return this.p.spieler[s].name; };
  Leitung.prototype.zeichne = function (amZug) {
    this.lage.tafel = this.tafel().map(function (z) {
      return { id: z.id, name: z.name, felder: z.felder || [], wert: z.wert == null ? '' : z.wert, amZug: z.id === amZug, raus: !!z.raus };
    });
  };
  Leitung.prototype.halte = function (s, auftrag) {
    this.lage.amZug = s; this.lage.auftrag = auftrag;
    this.zeichne(this.zeileVon(s));
    throw HALT;
  };
  Leitung.prototype.wurf = function (s, auftrag, steht, nurBild) {
    var e = this.p.eingaben[this.i];
    if (!e || e.a !== 'wurf') {
      this.lage.steht = steht == null ? VOLL : steht;
      this.lage.nurBild = !!nurBild;
      this.halte(s, auftrag);
    }
    this.i++;
    this.lage.protokoll.push({ spieler: s, wurf: { holz: e.holz, bild: e.bild, davor: e.davor } });
    return e;
  };
  Leitung.prototype.wahl = function (s, antworten, gesperrt, auftrag) {
    var e = this.p.eingaben[this.i];
    if (!e || e.a !== 'wahl') {
      this.lage.wahl = antworten;
      this.lage.gesperrt = gesperrt || [];
      this.halte(s, auftrag);
    }
    this.i++;
    return e.wahl;
  };
  Leitung.prototype.ende = function (pl, satz) {
    this.lage.amZug = null;
    this.lage.stechen = [];
    this.lage.auftrag = '';
    this.zeichne(null);
    this.lage.ergebnis = { plaetze: pl.filter(function (g) { return g.length; }), satz: this.gestochen ? satz.slice(0, -1) + ' nach Stechen.' : satz };
  };
  Leitung.prototype.namen = function (s) { var l = this; return liste(s.map(function (i) { return l.name(i); })); };
  Leitung.prototype.gewinnt = function (s) { return this.namen(s) + (s.length === 1 ? ' gewinnt' : ' gewinnen'); };
  // Bei Gleichstand an der Spitze werfen die Beteiligten je einmal, bis eine Person vorn liegt.
  Leitung.prototype.stechen = function (pl) {
    var l = this, spitze = pl[0], dahinter = [], anlass = 'Gleichstand';
    if (!spitze || spitze.length < 2) return pl;
    this.gestochen = true;
    while (spitze.length > 1) {
      this.lage.stechen = spitze;
      var wer = spitze.length > 3 ? spitze.length + ' Keglern' : this.namen(spitze);
      var holz = spitze.map(function (s) { return l.wurf(s, anlass + '. Stechen zwischen ' + wer + ', das höhere Holz gewinnt.').holz; });
      anlass = 'Wieder Gleichstand';
      var alt = spitze;
      var r = plaetze(holz).map(function (g) { return g.map(function (i) { return alt[i]; }); });
      dahinter = r.slice(1).concat(dahinter);
      spitze = r[0];
    }
    return [spitze].concat(dahinter, pl.slice(1));
  };

  /* ---------- Regeln ---------- */
  var SARG = 3, FUCHSZIEL = 21, RAUSZIEL = 30, BAUMRUNDEN = 5;
  var BAUM = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];

  function hausnummer(l, gross) {
    var STELLEN = ['Hunderter', 'Zehner', 'Einer'];
    var st = reihe(l.n, function () { return [null, null, null]; });
    var zahl = function (s) { return st[s].reduce(function (x, y) { return x * 10 + (y || 0); }, 0); };
    var offen = function (s) { return STELLEN.filter(function (_, i) { return s[i] === null; }).join(' und '); };
    l.tafel = function () { return st.map(function (f, s) { return { id: s, name: l.name(s), felder: f.map(function (x) { return x === null ? '·' : String(x); }), wert: '' }; }); };
    l.lage.runden = 3;
    for (var r = 1; r <= 3; r++) {
      l.lage.runde = r;
      for (var s = 0; s < l.n; s++) {
        var w = l.wurf(s, r === 1 ? (gross ? 'Triff möglichst viel. Danach wählst du die Stelle.' : 'Triff möglichst wenig, aber keinen Pudel.') : 'Noch offen: ' + offen(st[s]) + '.');
        var pudel9 = !gross && istPudel(w), h = pudel9 ? 9 : w.holz;
        var belegt = [0, 1, 2].filter(function (i) { return st[s][i] !== null; });
        // Beim letzten Wurf ist nur noch eine Stelle frei, da wird nicht gefragt.
        var platz = belegt.length === 2 ? [0, 1, 2].filter(function (i) { return belegt.indexOf(i) < 0; })[0]
          : l.wahl(s, STELLEN, belegt, pudel9 ? 'Pudel zählt hier 9. Wohin damit?' : h + ' Holz. Wohin damit?');
        st[s][platz] = h;
      }
    }
    var e = l.stechen(plaetze(reihe(l.n, zahl), !gross));
    l.ende(e, l.gewinnt(e[0]) + ' mit der Hausnummer ' + ('00' + zahl(e[0][0])).slice(-3) + '.');
  }

  // Punkte je Wurf und Summe
  function summentafel(l) {
    var p = reihe(l.n, function () { return []; });
    l.tafel = function () { return p.map(function (x, s) { return { id: s, name: l.name(s), felder: x.slice(-5).map(String), wert: String(summe(x)) }; }); };
    return p;
  }
  function fuehrung(p, s) {
    var su = p.map(summe), andere = su.filter(function (_, i) { return i !== s; });
    var d = (andere.length ? Math.max.apply(null, andere) : 0) - su[s];
    return d > 0 ? 'Rückstand: ' + d + '.' : d === 0 ? 'Gleichauf an der Spitze.' : 'Vorsprung: ' + -d + '.';
  }
  function summenende(l, p, einheit) {
    var e = l.stechen(plaetze(p.map(summe)));
    var n = summe(p[e[0][0]]);
    l.ende(e, l.gewinnt(e[0]) + ' mit ' + n + ' ' + (n === 1 && einheit === 'Punkten' ? 'Punkt' : einheit) + '.');
  }
  // Runden, in denen alle reihum einmal werfen
  function runden(l, zahl, fn) {
    l.lage.runden = zahl;
    for (var r = 1; r <= zahl; r++) { l.lage.runde = r; for (var s = 0; s < l.n; s++) fn(r, s); }
  }

  function vollen(l) {
    var p = summentafel(l);
    runden(l, 3, function (r, s) { p[s].push(l.wurf(s, r === 1 ? 'Drei Würfe in die Vollen, alles Holz zählt.' : fuehrung(p, s)).holz); });
    summenende(l, p, 'Holz');
  }
  function koenigspartie(l) {
    var p = summentafel(l);
    runden(l, 5, function (r, s) {
      var w = l.wurf(s, 'Fällt der König mit, zählt dein Holz im Quadrat.' + (r > 1 ? ' ' + fuehrung(p, s) : ''));
      var f = w.bild !== null ? enthaelt(w.bild, KOENIG) : l.wahl(s, ['Ja, gefallen', 'Nein, steht'], [], w.holz + ' Holz. Ist der König mitgefallen?') === 0;
      p[s].push(f ? w.holz * w.holz : w.holz);
    });
    summenende(l, p, 'Punkten');
  }
  function abraeumen(l) {
    var p = summentafel(l);
    l.lage.runden = l.n;
    for (var s = 0; s < l.n; s++) {
      l.lage.runde = s + 1;
      var steht = VOLL;
      for (var k = 1; k <= 3; k++) {
        var w = l.wurf(s, k === 1 ? 'Volles Bild. Du hast drei Würfe.' : (steht === VOLL ? 'Neu aufgestellt' : 'Noch ' + anzahl(steht) + ' stehen') + '. ' + (k === 2 ? 'Zweiter' : 'Letzter') + ' Wurf.', steht, true);
        p[s].push(w.holz);
        steht = ohne(steht, w.bild || LEER) || VOLL;
      }
    }
    summenende(l, p, 'Holz');
  }
  function bergUndTal(l) {
    var p = summentafel(l);
    runden(l, 8, function (r, s) {
      var berg = r % 2 === 1;
      var w = l.wurf(s, berg ? 'Berg: möglichst viel treffen.' : 'Tal: möglichst wenig treffen. Pudel zählt minus 9.');
      p[s].push(berg ? w.holz : -(istPudel(w) ? 9 : w.holz));
    });
    summenende(l, p, 'Punkten');
  }
  function immerMehr(l) {
    var p = summentafel(l), vorgabe = 0;
    runden(l, 5, function (r, s) {
      var h = l.wurf(s, vorgabe === 9 ? 'Die 9 ist nicht zu schlagen. Wirf trotzdem, dein Holz ist die neue Vorgabe.' : 'Du brauchst mindestens ' + (vorgabe + 1) + ' Holz.').holz;
      p[s].push(h > vorgabe ? h : 0);
      vorgabe = h;
    });
    summenende(l, p, 'Punkten');
  }
  function ebbeFlut(l) {
    var p = summentafel(l), stand = 1;
    var TEXT = { 0: 'Ebbe, alles zählt halb', 1: 'Normaler Stand', 2: 'Flut, alles zählt doppelt' };
    runden(l, 5, function (r, s) {
      var h = l.wurf(s, TEXT[stand] + '. 3 bringt Ebbe, 5 normal, 7 Flut.').holz;
      p[s].push(stand === 0 ? Math.floor(h / 2) : stand === 2 ? h * 2 : h);
      if (h === 3) stand = 0; else if (h === 5) stand = 1; else if (h === 7) stand = 2;
    });
    summenende(l, p, 'Punkten');
  }

  function rauswerfen(l) {
    var st = reihe(l.n, function () { return 0; });
    l.tafel = function () { return st.map(function (x, s) { return { id: s, name: l.name(s), wert: String(x) }; }); };
    for (;;) {
      for (var s = 0; s < l.n; s++) {
        // Wen kann ich mit diesem Wurf genau treffen?
        var ziele = [];
        st.forEach(function (x, g) { var d = x - st[s]; if (g !== s && d > 0 && d <= 9) ziele.push(d + ' wirft ' + l.name(g) + ' raus'); });
        var fehlt = RAUSZIEL - st[s];
        var h = l.wurf(s, [fehlt <= 9 ? fehlt + ' oder mehr gewinnt' : 'Noch ' + fehlt + ' bis zum Ziel'].concat(ziele.slice(0, 2)).join('. ') + '.').holz;
        if (!h) continue;
        st[s] += h;
        if (st[s] >= RAUSZIEL) {
          var p = plaetze(st).map(function (g) { return g.filter(function (x) { return x !== s; }); }).filter(function (g) { return g.length; });
          return l.ende([[s]].concat(p), l.name(s) + ' ist mit ' + st[s] + ' am Ziel.');
        }
        st.forEach(function (x, g) { if (g !== s && x === st[s]) st[g] = 0; });
      }
      l.lage.runde++;
    }
  }

  function fuchsjagd(l) {
    var erster = reihe(l.n, function () { return null; }), fuchs = null, vor = 0;
    var alle = reihe(l.n, function (i) { return i; });
    l.tafel = function () {
      if (fuchs !== null) {
        return [{ id: fuchs, name: 'Fuchs: ' + l.name(fuchs), wert: vor + ' vor' }]
          .concat(alle.filter(function (s) { return s !== fuchs; }).map(function (s) { return { id: s, name: l.name(s), wert: 'Jäger' }; }));
      }
      return alle.map(function (s) { return { id: s, name: l.name(s), wert: erster[s] === null ? '·' : String(erster[s]) }; });
    };
    alle.forEach(function (s) { erster[s] = l.wurf(s, 'Wer jetzt am meisten trifft, wird der Fuchs.').holz; });
    // Bei Gleichstand ist Fuchs, wer zuerst geworfen hat.
    var f = fuchs = erster.indexOf(Math.max.apply(null, erster));
    var jaeger = reihe(l.n - 1, function (i) { return (f + i + 1) % l.n; });
    var sortiert = jaeger.slice().sort(function (a, b) { return a - b; });
    for (var k = 1; k <= 2; k++) vor += l.wurf(f, 'Du bist der Fuchs. Vorlauf, Wurf ' + k + ' von 2.').holz;
    for (var j = 0; ;) {
      vor -= l.wurf(jaeger[j % jaeger.length], vor <= 9 && vor > 0 ? vor + ' Holz oder mehr fangen den Fuchs.' : 'Der Fuchs hat ' + vor + ' Holz Vorsprung.').holz;
      if (vor <= 0) return l.ende([sortiert, [f]], 'Gefangen! Die Jäger haben ' + l.name(f) + ' eingeholt.');
      vor += l.wurf(f, FUCHSZIEL - vor <= 9 ? (FUCHSZIEL - vor) + ' Holz oder mehr, und du bist entkommen.' : 'Lauf! Noch ' + vor + ' Vorsprung.').holz;
      if (vor >= FUCHSZIEL) return l.ende([[f], sortiert], l.name(f) + ' ist mit ' + vor + ' Holz Vorsprung entkommen.');
      j++;
      l.lage.runde = Math.floor(j / jaeger.length) + 1;
    }
  }

  function sarg(l) {
    var striche = reihe(l.n, function () { return 0; }), raus = [], steht = VOLL, ohneTreffer = 0, zug = 0;
    var lebt = function (s) { return striche[s] < SARG; };
    var strich = function (s) { striche[s]++; if (!lebt(s)) raus.push(s); };
    l.tafel = function () {
      return striche.map(function (x, s) { return { id: s, name: l.name(s), felder: reihe(SARG, function (i) { return i < x ? '|' : '·'; }), wert: lebt(s) ? '' : 'raus', raus: !lebt(s) }; });
    };
    if (l.n < 2) return;
    while (l.n - raus.length > 1) {
      var s = zug % l.n;
      l.lage.runde = Math.floor(zug / l.n) + 1;
      zug++;
      if (!lebt(s)) continue;
      var a = anzahl(steht);
      var w = l.wurf(s, steht === VOLL ? 'Volles Bild. Triff mindestens einen Kegel.' : 'Noch ' + a + (a === 1 ? ' steht' : ' stehen') + '. Räumst du ab, geht der Strich nach vorn.', steht, true);
      if (istPudel(w)) { strich(s); ohneTreffer++; } else {
        ohneTreffer = 0;
        steht = ohne(steht, w.bild || LEER);
        if (steht === LEER) {
          var v = (s + l.n - 1) % l.n;
          while (!lebt(v)) v = (v + l.n - 1) % l.n;
          strich(v);
          steht = VOLL;
        }
      }
      // Übersteht ein Bild eine ganze Runde, wird neu aufgestellt.
      if (ohneTreffer >= l.n - raus.length) { steht = VOLL; ohneTreffer = 0; }
    }
    var sieger = reihe(l.n, function (i) { return i; }).filter(lebt)[0];
    l.ende([[sieger]].concat(raus.slice().reverse().map(function (x) { return [x]; })), l.name(sieger) + ' bleibt übrig und gewinnt.');
  }

  /* Teamspiele. Reihenfolge: Teams abwechselnd. Fehlt einem Team jemand, wirft reihum ein Mitglied zusätzlich. */
  function reihenfolge(teams, runde) {
    var t = teams.filter(function (x) { return x.length; }), g = Math.max.apply(null, t.map(function (x) { return x.length; }).concat([0])), r = [];
    for (var platz = 0; platz < g; platz++) t.forEach(function (m, i) { r.push({ team: i, spieler: m[(platz + runde - 1) % m.length] }); });
    return r;
  }
  function zweiTeams(l) {
    var t = l.p.teams;
    l.zeileVon = function (s) { for (var i = 0; i < t.length; i++) if (t[i].indexOf(s) >= 0) return i; return 0; };
    return t.length === 2 && t[0].length > 0 && t[1].length > 0;
  }
  function teamende(l, werte, satz) {
    var t = l.p.teams;
    if (werte[0] === werte[1]) return l.ende([t[0].concat(t[1])], 'Unentschieden. Beide Teams stehen oben.');
    var s = werte[0] > werte[1] ? 0 : 1;
    l.ende([t[s], t[1 - s]], satz(TEAMS[s], s));
  }
  function tannenbaum(l) {
    if (!zweiTeams(l)) return;
    var b = [BAUM.slice(), BAUM.slice()], rest = function (t) { return summe(b[t]); };
    l.tafel = function () { return [0, 1].map(function (t) { return { id: t, name: TEAMS[t], felder: b[t].slice(1).map(String), wert: 'noch ' + rest(t) }; }); };
    l.lage.runden = BAUMRUNDEN;
    for (var r = 1; r <= BAUMRUNDEN; r++) {
      l.lage.runde = r;
      reihenfolge(l.p.teams, r).forEach(function (z) {
        var t = z.team, fehlt = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(function (k) { return b[t][k] > 0; }).join(', ');
        var h = l.wurf(z.spieler, TEAMS[t] + ' braucht noch ' + fehlt + '.').holz;
        if (!h) return;
        if (b[t][h] > 0) b[t][h]--; else if (b[1 - t][h] > 0) b[1 - t][h]--;
      });
      if (!rest(0) || !rest(1)) break;
    }
    teamende(l, [-rest(0), -rest(1)], function (n, s) { return n + ' hat nur noch ' + rest(s) + ' Zahlen im Baum.'; });
  }
  function mannschaftskampf(l) {
    if (!zweiTeams(l)) return;
    var p = [[0, 0, 0], [0, 0, 0]];
    l.tafel = function () { return [0, 1].map(function (t) { return { id: t, name: TEAMS[t], felder: p[t].map(String), wert: String(summe(p[t])) }; }); };
    l.lage.runden = 3;
    for (var r = 1; r <= 3; r++) {
      l.lage.runde = r;
      reihenfolge(l.p.teams, r).forEach(function (z) {
        var steht = VOLL;
        for (var k = 1; k <= 2; k++) {
          var w = l.wurf(z.spieler, TEAMS[z.team] + ', Wurf ' + k + ' von 2. Jedes Holz zählt ' + ['einfach', 'doppelt', 'dreifach'][r - 1] + '.', steht, true);
          p[z.team][r - 1] += w.holz * r;
          steht = ohne(steht, w.bild || LEER) || VOLL;
        }
      });
    }
    var su = p.map(summe);
    teamende(l, su, function (n, s) { return n + ' gewinnt mit ' + su[s] + ' zu ' + su[1 - s] + '.'; });
  }

  var REGELN = {
    'grosse-hausnummer': function (l) { hausnummer(l, true); }, 'kleine-hausnummer': function (l) { hausnummer(l, false); },
    'vollen': vollen, 'koenigspartie': koenigspartie, 'abraeumen': abraeumen, 'fuchsjagd': fuchsjagd, 'sargkegeln': sarg,
    'tannenbaum': tannenbaum, 'mannschaftskampf': mannschaftskampf, 'berg-und-tal': bergUndTal, 'rauswerfen': rauswerfen,
    'immer-mehr': immerMehr, 'ebbe-flut': ebbeFlut
  };

  /* ---------- Partie ---------- */
  // Gespeichert werden nur die Eingaben; der Stand folgt daraus. Rückgängig heißt: letzte Eingabe streichen.
  function neuePartie(o) { return { id: o.id || '', spielID: o.spielID, spieler: o.spieler, teams: o.teams || [], beginn: o.beginn || 0, eingaben: [] }; }
  function lage(p) {
    var l = new Leitung(p), regel = REGELN.hasOwnProperty(p.spielID) ? REGELN[p.spielID] : null;
    if (p.spieler.length && regel) { try { regel(l); } catch (e) { if (e !== HALT) throw e; } }
    return l.lage;
  }
  function rundentext(l) {
    if (l.stechen.length) return 'Stechen um Platz 1';
    return 'Runde ' + l.runde + (l.runden ? ' von ' + l.runden : '');
  }
  var eWurf = function (w) { return { a: 'wurf', holz: w.holz, bild: w.bild, davor: w.davor }; };
  var eWahl = function (i) { return { a: 'wahl', wahl: i }; };
  // Nimmt eine Eingabe nur an, wenn sie gerade passt. Rückgabe: angenommen.
  function gib(p, e) {
    var l = lage(p);
    if (l.ergebnis || l.amZug === null) return false;
    if (e.a === 'wurf') { if (l.wahl.length || e.davor !== l.steht || (e.bild === null && l.nurBild)) return false; }
    else if (!(e.wahl >= 0 && e.wahl < l.wahl.length) || l.gesperrt.indexOf(e.wahl) >= 0) return false;
    p.eingaben.push(e);
    return true;
  }
  function zurueck(p) {
    // Eine Wahl gehört zum Wurf davor: beides zusammen zurücknehmen.
    while (p.eingaben.length && p.eingaben[p.eingaben.length - 1].a === 'wahl') p.eingaben.pop();
    p.eingaben.pop();
  }
  // Wer sich bereit machen kann. Durchgespielt mit dem schlechtesten und dem besten Wurf; nur wenn beide dieselbe Person ergeben, steht sie fest.
  function naechster(p) {
    var start = lage(p).amZug;
    var danach = function (alles) {
      var q = Object.assign({}, p, { eingaben: p.eingaben.slice() });
      for (var i = 0; i < 12; i++) {
        var l = lage(q);
        if (l.amZug === null) return null;
        if (l.amZug !== start) return l.amZug;
        var frei = l.wahl.map(function (_, k) { return k; }).filter(function (k) { return l.gesperrt.indexOf(k) < 0; });
        gib(q, l.wahl.length ? eWahl(frei[0]) : eWurf(wurfBild(alles ? l.steht : LEER, l.steht)));
      }
      return null;
    };
    var a = danach(false);
    return a === danach(true) ? a : null;
  }
  // Teams auslosen: möglichst gleich groß, reihum verteilt.
  function auslosen(n, zufall) {
    var a = reihe(n, function (i) { return i; }), t = [[], []];
    for (var i = n - 1; i > 0; i--) { var j = Math.floor((zufall || Math.random)() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    a.forEach(function (s, k) { t[k % 2].push(s); });
    return t;
  }

  /* ---------- Abendplaner ---------- */
  var EHRUNG = 5, PAUSE = 10;
  var RUNDEN = { locker: 'Lockere Runde', gemischt: 'Mit Kindern oder Neulingen', sportlich: 'Ehrgeizige Runde' };
  var WUENSCHE = { gemischt: 'Von allem etwas', gruppe: 'Lieber Teams', einzel: 'Jeder für sich' };
  function wunsch(o) {
    return Object.assign({ minuten: 180, kegler: 8, gruppe: 'locker', wunsch: 'gemischt', bahnen: 1, sekundenJeWurf: 35, mitKoenig: true, stammspiele: [], variante: 0 }, o);
  }
  function wurfMinuten(kegler, wuerfe, sekunden, bahnen) { return Math.max(1, Math.ceil(kegler * wuerfe * sekunden / Math.max(1, bahnen) / 60)); }
  function minuten(s, w) { return wurfMinuten(w.kegler, s.wuerfeJeKegler, w.sekundenJeWurf, w.bahnen) + s.erklaerMinuten; }
  function rechnung(s, w) {
    return w.kegler + ' Kegler × ' + s.wuerfeJeKegler + (s.wuerfeJeKegler === 1 ? ' Wurf × ' : ' Würfe × ') + w.sekundenJeWurf + ' s' + (w.bahnen > 1 ? ' ÷ ' + w.bahnen + ' Bahnen' : '') +
      ' = ' + (minuten(s, w) - s.erklaerMinuten) + ' min, dazu ' + s.erklaerMinuten + ' min Erklären';
  }
  // Je höher, desto lieber. Nachvollziehbar in Punkten statt geraten.
  function eignung(s, w) {
    var p = w.stammspiele.indexOf(s.id) >= 0 ? 5 : 0, g = s.schwierigkeit;
    if (w.gruppe === 'gemischt') p += g === 'leicht' ? 4 : g === 'mittel' ? 0 : -6;
    else if (w.gruppe === 'locker') p += g === 'leicht' ? 2 : g === 'mittel' ? 1 : -2;
    else p += g === 'leicht' ? 0 : 2;
    if (w.wunsch === 'gruppe') p += s.inTeams ? 5 : 0;
    else if (w.wunsch === 'einzel') p += s.inTeams ? -8 : 1;
    return p + (s.gefuehrt ? 2 : 0) + (s.art === 'klassiker' ? 1 : 0) + (s.eigenes ? 3 : 0);
  }
  var passt = function (s, n) { return s.kegler[0] <= n && n <= s.kegler[1]; };

  function plane(w, katalog) {
    // Nach Eignung sortiert; bei Gleichstand gilt die Reihenfolge des Katalogs.
    var passend = katalog.filter(function (s) { return passt(s, w.kegler); }).map(function (s, i) { return { s: s, i: i, e: eignung(s, w) }; })
      .sort(function (a, b) { return b.e - a.e || a.i - b.i; }).map(function (x) { return x.s; });
    var rest = w.minuten, einwerfen = wurfMinuten(w.kegler, 2, w.sekundenJeWurf, w.bahnen);
    rest -= einwerfen;
    // Eine Pause je volle Stunde nach der ersten; bei 1 Stunde keine.
    var pausen = Math.max(0, Math.floor(w.minuten / 60) - 1);
    rest -= pausen * PAUSE;
    // Königsspiel zuerst einplanen, es steht am Ende.
    var koenig = null;
    if (w.mitKoenig) {
      var k = passend.filter(function (s) { return s.art === 'koenig'; });
      koenig = k.filter(function (s) { return minuten(s, w) + EHRUNG <= Math.trunc(rest / 2); })[0] ||
        k.reduce(function (m, s) { return m && minuten(m, w) <= minuten(s, w) ? m : s; }, null);
      if (koenig && minuten(koenig, w) + EHRUNG <= rest) rest -= minuten(koenig, w) + EHRUNG; else koenig = null;
    }
    var vorrat = passend.filter(function (s) { return s.art !== 'koenig'; });
    if (w.variante > 0 && vorrat.length) {
      // „Andere Folge“: die bisher vorderen Spiele rücken nach hinten.
      var n = w.variante * 3 % vorrat.length;
      vorrat = vorrat.slice(n).concat(vorrat.slice(0, n));
    }
    // Der Wunsch gilt auch bei „Andere Folge“.
    var team = vorrat.filter(function (s) { return s.inTeams; }), solo = vorrat.filter(function (s) { return !s.inTeams; });
    if (w.wunsch === 'gruppe') vorrat = team.concat(solo); else if (w.wunsch === 'einzel') vorrat = solo;
    var folge = [];
    for (;;) {
      var m = vorrat.filter(function (s) { return minuten(s, w) <= rest; });
      if (!m.length) break;
      // Abwechslung: nach einem Teamspiel lieber ein Einzelspiel und umgekehrt.
      var letztes = folge[folge.length - 1];
      var s = m.filter(function (x) { return w.wunsch !== 'gemischt' || !letztes || letztes.inTeams !== x.inTeams; })[0] || m[0];
      folge.push(s);
      vorrat = vorrat.filter(function (x) { return x.id !== s.id; });
      rest -= minuten(s, w);
    }
    // Aufstellen mit Uhrzeiten; Pausen so gleichmäßig wie möglich zwischen die Spiele.
    var punkte = [], t = 0;
    var dazu = function (art, titel, min, r, id) { punkte.push({ id: punkte.length, art: art, titel: titel, spielID: id || null, minuten: min, beginn: t, rechnung: r }); t += min; };
    dazu('einwerfen', 'Einwerfen', einwerfen, w.kegler + ' Kegler × 2 Würfe × ' + w.sekundenJeWurf + ' s' + (w.bahnen > 1 ? ' ÷ ' + w.bahnen + ' Bahnen' : ''));
    var alle = folge.concat(koenig ? [koenig] : []);
    var offen = Math.min(pausen, Math.max(0, alle.length - 1)), abstand = Math.floor(w.minuten / (pausen + 1));
    alle.forEach(function (s, i) {
      if (offen > 0 && i > 0 && (t >= abstand * (pausen - offen + 1) - 10 || alle.length - i <= offen)) { dazu('pause', 'Pause', PAUSE, 'Eine Pause je Stunde'); offen--; }
      dazu('spiel', s.name, minuten(s, w), rechnung(s, w), s.id);
    });
    if (koenig) dazu('ehrung', 'Königsehrung', EHRUNG, 'Krone, Foto, Applaus');
    return { wunsch: w, punkte: punkte };
  }
  // Spiele streichen, ohne neu zu mischen: Der Rest rückt vor, die Zeit wird Luft.
  function streiche(plan, ids) {
    if (!ids.length) return plan;
    var p = plan.punkte.filter(function (x) { return !x.spielID || ids.indexOf(x.spielID) < 0; });
    var koenigDa = p.some(function (x, i) { return x.art === 'ehrung' && p[i - 1] && p[i - 1].art === 'spiel' && plan.punkte.indexOf(x) - plan.punkte.indexOf(p[i - 1]) === 1; });
    p = p.filter(function (x) { return x.art !== 'ehrung' || koenigDa; });
    // Pausen nur zwischen zwei Spielen
    p = p.filter(function (x, i) {
      return x.art !== 'pause' || (p.slice(i + 1).some(function (y) { return y.art === 'spiel'; }) && p[i - 1] && p[i - 1].art === 'spiel');
    });
    var t = 0;
    return { wunsch: plan.wunsch, punkte: p.map(function (x, i) { var y = Object.assign({}, x, { id: i, beginn: t }); t += x.minuten; return y; }) };
  }
  var planMinuten = function (p) { return summe(p.punkte.map(function (x) { return x.minuten; })); };

  /* ---------- Clubchronik ---------- */
  // Bericht einer beendeten Partie; null, solange sie läuft.
  function bericht(p, spiel, o) {
    var l = lage(p);
    if (!l.ergebnis) return null;
    var werte = [], platz = 1;
    l.ergebnis.plaetze.forEach(function (g) {
      g.forEach(function (i) {
        var w = l.protokoll.filter(function (x) { return x.spieler === i; }).map(function (x) { return x.wurf; });
        werte.push({ mid: p.spieler[i].id, platz: platz, holz: summe(w.map(function (x) { return x.holz; })), wuerfe: w.length,
          pudel: w.filter(istPudel).length, kraenze: w.filter(istKranz).length, alleNeune: w.filter(istAlleNeune).length });
      });
      platz += g.length;
    });
    return { id: p.id, spielID: p.spielID, name: spiel.name, aid: o.aid || null, datum: o.datum, ende: o.ende, koenig: spiel.art === 'koenig', werte: werte };
  }
  var siegerVon = function (b) { return b.werte.filter(function (w) { return w.platz === 1; }).map(function (w) { return w.mid; }); };

  // Besuchte Abende in Folge, vom letzten Abend rückwärts. Entschuldigt fehlen unterbricht nicht.
  function serie(mid, abende) {
    var n = 0, a = abende.slice().sort(function (x, y) { return x.datum < y.datum ? 1 : x.datum > y.datum ? -1 : 0; });
    for (var i = 0; i < a.length; i++) {
      if (a[i].anwesend.indexOf(mid) >= 0) n++;
      else if (!(a[i].entschuldigt && a[i].entschuldigt.indexOf(mid) >= 0)) break;
    }
    return n;
  }
  var abz = function (id, name, text, farbe, stand, ziel) { return { id: id, name: name, text: text, farbe: farbe, stand: stand, ziel: ziel, verdient: stand >= ziel }; };
  var verschieden = function (b) { var m = {}; b.forEach(function (x) { m[x.spielID] = 1; }); return Object.keys(m).length; };
  function abzeichenPerson(mid, berichte, abende) {
    var w = [];
    berichte.forEach(function (b) { b.werte.forEach(function (x) { if (x.mid === mid) w.push(x); }); });
    var su = function (k) { return summe(w.map(function (x) { return x[k] || 0; })); };
    var siege = berichte.filter(function (b) { return siegerVon(b).indexOf(mid) >= 0; });
    return [
      abz('alle9', 'Alle Neune', 'Einmal alle neun in einem Wurf', 'gold', su('alleNeune'), 1),
      abz('kranz', 'Kranz', 'Acht fallen, der König steht', 'gruen', su('kraenze'), 1),
      abz('krone', 'Krone', 'Eine Königspartie gewonnen', 'rot', siege.filter(function (b) { return b.koenig; }).length, 1),
      abz('sauber', 'Saubere Bahn', 'Ein Spiel ab fünf Würfen ohne Pudel', 'gruen', w.some(function (x) { return x.wuerfe >= 5 && !x.pudel; }) ? 1 : 0, 1),
      abz('vielseitig', 'Vielseitig', 'Fünf verschiedene Spiele gewonnen', 'gold', verschieden(siege), 5),
      abz('treu', 'Stammgast', 'Fünf Abende in Folge dabei', 'gruen', serie(mid, abende), 5),
      abz('holz1000', 'Tausend Holz', 'Tausend Holz in geführten Spielen', 'rot', su('holz'), 1000)
    ];
  }
  function abzeichenClub(berichte, abende) {
    return [
      abz('c-abende', 'Zehn Abende', 'Zehn Kegelabende abgeschlossen', 'gruen', abende.filter(function (a) { return a.zu; }).length, 10),
      abz('c-spiele', 'Entdecker', 'Zwölf verschiedene Spiele gespielt', 'gold', verschieden(berichte), 12),
      abz('c-neune', 'Neun mal Neune', 'Zusammen neunmal Alle Neune', 'rot', summe(berichte.map(function (b) { return summe(b.werte.map(function (w) { return w.alleNeune || 0; })); })), 9)
    ];
  }
  // Welche Abzeichen durch diesen Bericht neu dazukamen: [{mid, abzeichen}]
  function abzeichenNeu(b, bisher, abende) {
    return b.werte.map(function (w) {
      var vorher = abzeichenPerson(w.mid, bisher, abende);
      return { mid: w.mid, abzeichen: abzeichenPerson(w.mid, bisher.concat([b]), abende).filter(function (a, i) { return a.verdient && !vorher[i].verdient; }) };
    }).filter(function (x) { return x.abzeichen.length; });
  }
  // Spiele, die der Club oft gespielt hat; der Planer bevorzugt sie.
  function stammspiele(berichte) {
    var n = {};
    berichte.forEach(function (b) { n[b.spielID] = (n[b.spielID] || 0) + 1; });
    return Object.keys(n).filter(function (k) { return n[k] > 1; }).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).slice(0, 4);
  }

  // Vergangene Spiele für den Beispielclub, damit Chronik und Abzeichen etwas zeigen.
  function beispielBerichte(kegler, abende, katalog) {
    var folge = ['grosse-hausnummer', 'tannenbaum', 'vollen', 'fuchsjagd', 'grosse-hausnummer', 'koenigspartie', 'abraeumen', 'vollen'];
    var zu = abende.filter(function (a) { return a.zu; }), r = [];
    if (!zu.length) return r;
    folge.forEach(function (id, i) {
      var s = katalog.filter(function (x) { return x.id === id; })[0], a = zu[Math.floor(i * zu.length / folge.length)];
      var da = kegler.filter(function (k) { return a.anwesend.indexOf(k.id) >= 0; });
      if (!s || !da.length) return;
      r.push({ id: 'beispiel-' + i, spielID: id, name: s.name, aid: a.id, datum: a.datum, ende: (a.angelegt || 0) + i * 900000, koenig: s.art === 'koenig',
        werte: da.map(function (_, p) {
          return { mid: da[(p + i * 2) % da.length].id, platz: s.inTeams ? p % 2 + 1 : p + 1, holz: Math.max(4, 22 - p * 2 + i % 3), wuerfe: s.wuerfeJeKegler,
            pudel: (p + i) % 5 === 4 ? 1 : 0, kraenze: (p * 3 + i) % 11 === 1 ? 1 : 0, alleNeune: (p + i * 5) % 13 === 0 ? 1 : 0 };
        }) });
    });
    return r;
  }

  root.KeglerSpiele = {
    VOLL: VOLL, LEER: LEER, KRANZ: KRANZ, KOENIG: KOENIG, TEAMS: TEAMS, RUNDEN: RUNDEN, WUENSCHE: WUENSCHE,
    bild: bild, enthaelt: enthaelt, anzahl: anzahl, kegel: kegel, ohne: ohne, wurfBild: wurfBild, wurfZahl: wurfZahl,
    istPudel: istPudel, istAlleNeune: istAlleNeune, istKranz: istKranz,
    gefuehrt: Object.keys(REGELN), neuePartie: neuePartie, lage: lage, rundentext: rundentext, eWurf: eWurf, eWahl: eWahl, gib: gib, zurueck: zurueck,
    naechster: naechster, auslosen: auslosen, liste: liste,
    wunsch: wunsch, wurfMinuten: wurfMinuten, minuten: minuten, plane: plane, streiche: streiche, planMinuten: planMinuten, passt: passt,
    bericht: bericht, siegerVon: siegerVon, serie: serie, abzeichenPerson: abzeichenPerson, abzeichenClub: abzeichenClub, abzeichenNeu: abzeichenNeu,
    stammspiele: stammspiele, beispielBerichte: beispielBerichte
  };
})(typeof window !== 'undefined' ? window : globalThis);
