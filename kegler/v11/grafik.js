/* Kegler 1.0 – Zeichnungen als SVG-Text: Kegel, Lampen, Bahn, Holz, Abzeichen. Maße wie in ios/App/Kegler/Bahn/*.swift.
   Verläufe und Kegelform stehen einmal in DEFS (kommt beim Start in die Seite). Keine Nutzertexte in diesem Modul. */
(function (root) {
  'use strict';
  var F = { halle: '#12231C', wand: '#1B352B', tafel: '#0B1713', rinne: '#0A1511', hell: '#EBC48C', dunkel: '#C98F52', fuge: '#9A6430', schatten: '#5B3613', gruen: '#0E5A44', rot: '#8A2135', lampe: '#FFCB47', aus: '#24352E' };
  var PLATZ = { 9: [0, 0], 7: [-1, 1], 8: [1, 1], 4: [-2, 2], 5: [0, 2], 6: [2, 2], 2: [-1, 3], 3: [1, 3], 1: [0, 4] };
  // Von hinten nach vorn, damit vordere Kegel hintere verdecken.
  var VON_HINTEN = [9, 7, 8, 4, 5, 6, 2, 3, 1];
  var NAMEN = { 1: 'Vorderkegel', 2: 'vorn links', 3: 'vorn rechts', 4: 'außen links', 5: 'König', 6: 'außen rechts', 7: 'hinten links', 8: 'hinten rechts', 9: 'Hinterkegel' };
  var an = function (b, k) { return (b & 1 << (k - 1)) !== 0; };
  var z = function (n) { return Math.round(n * 100) / 100; };

  var KEGEL = 'M0-50C7-50 11-45 11-39C11-33 7-30 6-25C5-19 15-12 16 3C17 16 12 28 9 34L-9 34C-12 28-17 16-16 3C-15-12-5-19-6-25C-7-30-11-33-11-39C-11-45-7-50 0-50Z';
  var BAND = 'M-6.2-26Q0-23.5 6.2-26L6.6-21.5Q0-19-6.6-21.5Z';
  function verlauf(id, art, stufen) { return '<' + art + ' id="' + id.split(' ')[0] + '"' + id.slice(id.indexOf(' ')) + '>' + stufen.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>'; }).join('') + '</' + art + '>'; }
  var LG = 'linearGradient', RG = 'radialGradient';
  var DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
    verlauf('g-kegel x1="0" x2="1" y1="0" y2="0"', LG, [[0, '#FFFFFF'], [0.5, '#F6F4EE'], [1, '#CFC9BA']]) +
    verlauf('g-holz x1="0" x2="0" y1="0" y2="1"', LG, [[0, F.dunkel], [1, F.hell]]) +
    verlauf('g-gold x1="0" x2="0" y1="0" y2="1"', LG, [[0, '#FFF3C9'], [1, F.lampe]]) +
    verlauf('g-lampe ', RG, [[0, '#FFF3C9'], [1, F.lampe]]) +
    verlauf('g-schein ', RG, [[0, F.lampe, 0.5], [0.4, F.lampe, 0.38], [1, F.lampe, 0]]) +
    verlauf('g-licht ', RG, [[0, '#FFF3C9', 0.42], [1, '#FFF3C9', 0]]) +
    verlauf('g-kugel cx="0.33" cy="0.3" r="0.8"', RG, [[0, '#C44A5C'], [0.5, F.rot], [1, '#4A0E1B']]) +
    verlauf('g-m-gruen cx="0.5" cy="0" r="1"', RG, [[0, F.wand], [1, F.halle]]) +
    verlauf('g-m-rot cx="0.5" cy="0" r="1"', RG, [[0, '#A8334A'], [1, F.rot]]) +
    '<symbol id="s-kegel" viewBox="-20 -54 40 92" overflow="visible"><path d="' + KEGEL + '" fill="url(#g-kegel)"/><path d="' + BAND + '" fill="' + F.gruen + '"/></symbol>' +
    '<symbol id="s-koenig" viewBox="-20 -54 40 92" overflow="visible"><path d="' + KEGEL + '" fill="url(#g-kegel)"/><path d="' + BAND + '" fill="' + F.rot + '"/><path d="' + krone(-9, -64, 18, 12) + '" fill="' + F.lampe + '"/></symbol>' +
    '</defs></svg>';
  function krone(x, y, b, h) {
    return 'M' + [[0.06, 1], [0, 0.17], [0.28, 0.58], [0.5, 0], [0.72, 0.58], [1, 0.17], [0.94, 1]].map(function (p) { return z(x + p[0] * b) + ' ' + z(y + p[1] * h); }).join('L') + 'Z';
  }
  function use(koenig, x, y, h) { return '<use href="#s-' + (koenig ? 'koenig' : 'kegel') + '" x="' + z(x) + '" y="' + z(y) + '" width="' + z(h * 40 / 92) + '" height="' + z(h) + '"/>'; }
  function kegel(koenig, klasse) { return '<svg class="' + (klasse || 'kegelbild') + '" viewBox="-20 -54 40 92" aria-hidden="true" focusable="false"><use href="#s-' + (koenig ? 'koenig' : 'kegel') + '" x="-20" y="-54" width="40" height="92"/></svg>'; }

  // Lampen in einem Feld der Breite b, Mitte (mx, my). nacheinander: jede Lampe mit eigener Startzeit.
  function lampenteile(bits, mx, my, b, aus, folge) {
    var s = b / 6.05, r = s * 0.42, t = '';
    VON_HINTEN.forEach(function (k) {
      var x = z(mx + PLATZ[k][0] * s), y = z(my + (PLATZ[k][1] - 2) * s);
      var zeit = folge ? ' class="lampe-an" style="animation-delay:' + folge.indexOf(k) * 90 + 'ms"' : '';
      if (!an(bits, k) || folge) t += '<circle cx="' + x + '" cy="' + y + '" r="' + z(r) + '" fill="' + (aus || F.aus) + '"' + '/>';
      if (an(bits, k)) t += '<g' + zeit + '><circle cx="' + x + '" cy="' + y + '" r="' + z(r * 2.4) + '" fill="url(#g-schein)"/><circle cx="' + x + '" cy="' + y + '" r="' + z(r) + '" fill="url(#g-lampe)"/></g>';
    });
    return t;
  }
  function lampen(bits, klasse, aus, folge) { return '<svg class="' + (klasse || 'lampen') + '" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + lampenteile(bits, 50, 50, 100, aus, folge) + '</svg>'; }

  function poly(p, f) { return '<polygon points="' + p + '" fill="' + f + '"/>'; }
  // Blick die Bahn hinunter: Halle, Lampentafel, Rinnen, Ahorn, Kegel und Kugel. Gezeichnet auf 300 × 190, seitlich mit Überstand.
  function bahnblick(gefallen, klasse) {
    var t = '<svg class="' + (klasse || 'bahn') + '" viewBox="0 0 300 190" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Blick die Kegelbahn hinunter">' +
      '<ellipse cx="150" cy="92" rx="150" ry="70" fill="url(#g-licht)"/>' +
      poly('-38,190 103,92 197,92 338,190', F.wand) + poly('110,92 116,92 20,190 -6,190', F.rinne) + poly('184,92 190,92 306,190 280,190', F.rinne) + poly('116,92 184,92 280,190 20,190', 'url(#g-holz)');
    for (var i = 1; i < 9; i++) t += '<path d="M' + z(116 + 68 * i / 9) + ' 92L' + z(20 + 260 * i / 9) + ' 190" stroke="' + F.fuge + '" stroke-opacity=".35" stroke-width=".8"/>';
    t += '<ellipse cx="217.8" cy="167.5" rx="19.8" ry="5" fill="' + F.schatten + '" fill-opacity=".35"/><circle cx="216" cy="150" r="18" fill="url(#g-kugel)"/>' +
      '<rect x="104" y="8" width="92" height="62" rx="9" fill="' + F.tafel + '" stroke="' + F.wand + '"/>' + lampenteile(gefallen, 150, 39, 54);
    VON_HINTEN.forEach(function (k) { if (!an(gefallen, k)) t += use(k === 5, 150 + PLATZ[k][0] * 11 - 5.43, 81 + PLATZ[k][1] * 3.6 - 12.5, 25); });
    return t + '</svg>';
  }
  // Ahorndielen mit fester Maserung
  function dielen(n) {
    var h = 120 / n, t = '';
    for (var i = 0; i < n; i++) {
      var y = i * h, a = 0.12 + [0, 0.1, 0.04, 0.14, 0.02, 0.08][i % 6] * 2;
      t += '<rect y="' + z(y) + '" width="300" height="' + z(h + 0.5) + '" fill="' + F.hell + '"/><rect y="' + z(y) + '" width="300" height="' + z(h + 0.5) + '" fill="' + F.dunkel + '" fill-opacity="' + z(a) + '"/>';
      for (var m = 0; m < 3; m++) {
        var my = y + h * (0.25 + 0.25 * m), v = (i * 37 + m * 53) % 100 / 100;
        t += '<path class="ader" d="M' + z(150 * v) + ' ' + z(my) + 'Q' + z(150 * (v + 0.4)) + ' ' + z(my - h * 0.16) + ' ' + z(300 * (0.45 + v * 0.55)) + ' ' + z(my) + '"/>';
      }
      t += '<path class="fuge" d="M0 ' + z(y) + 'H300M' + z(3 * ((i * 41 + 23) % 100)) + ' ' + z(y) + 'v' + z(h) + '"/>';
    }
    return '<svg class="dielen" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + t + '</svg>';
  }
  // Neun Kegel auf Ahorn: der Eingang zum Katalog
  function kegelreihe() {
    var t = '';
    for (var k = 1; k <= 9; k++) { var h = k === 5 ? 78 : 66, x = 150 + (k - 5) * 31; t += '<ellipse cx="' + (x + 1) + '" cy="98" rx="' + (k === 5 ? 16 : 13) + '" ry="3.5" fill="' + F.schatten + '" fill-opacity=".3"/>' + use(k === 5, x - h * 20 / 92, 101 - h, h); }
    return '<svg class="kegelreihe" viewBox="0 0 300 124" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' + t + '</svg>';
  }

  // Gezeichnetes Abzeichen: Ahornrand, farbiger Grund, ein Motiv von der Bahn. d = 86 ist der Durchmesser der farbigen Fläche.
  var MOTIV = {
    'alle9': function () { return lampenteile(511, 50, 50, 69); },
    'kranz': function () { return lampenteile(495, 50, 50, 69); },
    'krone': function () { return '<path d="' + krone(26.8, 33.7, 46.4, 32.7) + '" fill="url(#g-gold)"/>'; },
    'sauber': function () {
      var t = poly('42.3,22.5 57.7,22.5 81,93 19,93', 'url(#g-holz)');
      [-0.33, 0, 0.33].forEach(function (x) { t += '<path d="M' + z(50 + x * 7.7) + ' 22.5L' + z(50 + x * 31) + ' 93" stroke="' + F.fuge + '" stroke-opacity=".5"/>'; });
      return t + '<circle cx="50" cy="60" r="12.9" fill="url(#g-kugel)"/>';
    },
    'vielseitig': function () { return [[-0.22, -0.18], [0.22, -0.18], [0, 0.02], [-0.22, 0.22], [0.22, 0.22]].map(function (o) { return '<path d="' + krone(50 + 86 * o[0] - 9.5, 50 + 86 * o[1] - 6.7, 19, 13.3) + '" fill="url(#g-gold)"/>'; }).join(''); },
    'treu': function () { return bogen(5); }, 'c-abende': function () { return bogen(10); },
    'holz1000': function () {
      return [0, 1, 2].map(function (i) { var b = i === 1 ? 60 : 48, h = i === 1 ? 19 : 13, y = [25.5, 41, 62.5][i]; return '<rect x="' + (50 - b / 2) + '" y="' + y + '" width="' + b + '" height="' + h + '" rx="2.6" fill="url(#g-holz)" stroke="' + F.fuge + '" stroke-opacity=".7"/>'; }).join('') +
        '<text x="50" y="56" text-anchor="middle" font-size="15.5" font-weight="800" fill="' + F.schatten + '">1000</text>';
    },
    'c-spiele': function () { var t = ''; for (var i = 0; i < 12; i++) t += licht(50 + 31 * Math.cos(Math.PI * i / 6), 50 + 31 * Math.sin(Math.PI * i / 6), 3.7); return t + '<circle cx="50" cy="50" r="16.3" fill="url(#g-kugel)"/>'; },
    'c-neune': function () { return VON_HINTEN.map(function (k) { return use(k === 5, 50 + 12 * PLATZ[k][0] - 4.7, 50 + 11.2 * (PLATZ[k][1] - 2) - 10.75, 21.5); }).join(''); }
  };
  function licht(x, y, r) { return '<circle cx="' + z(x) + '" cy="' + z(y) + '" r="' + z(r * 2) + '" fill="url(#g-schein)"/><circle cx="' + z(x) + '" cy="' + z(y) + '" r="' + z(r) + '" fill="url(#g-gold)"/>'; }
  function bogen(n) {
    var t = use(false, 50 - 10.5, 50 + 11.2 - 24, 48);
    for (var i = 0; i < n; i++) { var w = Math.PI * (1.08 + 0.84 * i / (n - 1)); t += licht(50 + 31.8 * Math.cos(w), 53.4 + 31.8 * Math.sin(w), n > 5 ? 3.2 : 4.3); }
    return t;
  }
  function medaille(id, farbe, verdient) {
    return '<svg class="medaille' + (verdient ? '' : ' blass') + '" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="49.5" fill="url(#g-holz)" stroke="' + F.fuge + '" stroke-opacity=".55"/>' +
      '<circle cx="50" cy="50" r="43" fill="url(#g-m-' + (farbe === 'rot' ? 'rot' : 'gruen') + ')"/>' + (MOTIV.hasOwnProperty(id) ? MOTIV[id]() : '') + '</svg>';
  }

  root.KeglerGrafik = { FARBEN: F, PLATZ: PLATZ, VON_HINTEN: VON_HINTEN, NAMEN: NAMEN, DEFS: DEFS, kegel: kegel, lampen: lampen, bahnblick: bahnblick, dielen: dielen, kegelreihe: kegelreihe, medaille: medaille };
})(typeof window !== 'undefined' ? window : globalThis);
