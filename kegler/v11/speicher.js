/* Kegler 1.0 – Öffnen und Übernehmen der gespeicherten Daten. Ohne DOM, der Speicher wird übergeben.
   Grundsatz: Was da ist, bleibt da. Vor der ersten Umstellung wird der alte Text Zeichen für Zeichen unter
   „kegler.v1.vor-1.0“ abgelegt und diese Kopie nie überschrieben. Klappt etwas nicht, wird nichts geschrieben. */
(function (root) {
  'use strict';
  var KEY = 'kegler.v1', KOPIE = 'kegler.v1.vor-1.0';
  var K = root.KeglerKern;

  // Legt den Text unter dem ersten freien Namen ab. Eine vorhandene Kopie bleibt immer, wie sie ist.
  function kopieAblegen(store, roh) {
    for (var i = 1; i < 100; i++) {
      var name = i === 1 ? KOPIE : KOPIE + '.' + i, da = store.getItem(name);
      if (da === roh) return name;
      if (da == null) {
        store.setItem(name, roh);
        if (store.getItem(name) !== roh) throw new Error('Kopie stimmt nicht');
        return name;
      }
    }
    throw new Error('Zu viele Kopien');
  }

  var fingerabdruck = function (S) {
    var g = K.summe(S);
    return JSON.stringify([g, S.members.map(function (m) { return [m.id, m.name, K.summe(S, function (b) { return b.mid === m.id; })]; }), S.abende.length, S.koenige || {}, S.buchungen]);
  };

  // Text → geprüfter Stand. Wirft, wenn es kein Kegler-Stand ist oder die Umstellung etwas verändern würde.
  function lesen(roh) {
    var d = JSON.parse(roh);
    if (!d || typeof d !== 'object' || !d.settings || typeof d.settings !== 'object' || !Array.isArray(d.members) || !Array.isArray(d.buchungen)) throw new Error('Kein Kegler-Stand');
    if (d.version > K.VERSION) throw new Error('Neuere Fassung');
    if (d.abende != null && !Array.isArray(d.abende)) throw new Error('Abende unlesbar');
    var vorher = fingerabdruck(Object.assign({}, d, { abende: d.abende || [] }));
    var S = K.normalisieren(d);
    if (fingerabdruck(S) !== vorher) throw new Error('Summen weichen ab');
    K.csvText(S);
    return S;
  }

  /* Ergebnis: { status, S, roh }
     neu         noch nichts gespeichert
     ok          schon auf 1.0
     umgestellt  gerade übernommen, Kopie liegt sicher
     alt         Kopie oder Umstellung nicht möglich (Speicher voll): Daten nutzbar, am Gespeicherten wurde nichts geändert
     unlesbar    Text beschädigt: nichts angefasst, S ist leer und darf nicht darüber gespeichert werden
     gesperrt    Der Browser gibt keinen Speicher her */
  function oeffne(store, jetzt) {
    var roh;
    try { roh = store.getItem(KEY); } catch (e) { return { status: 'gesperrt', S: K.normalisieren(null), roh: null }; }
    if (roh == null || roh === 'null') return { status: 'neu', S: neu(jetzt), roh: null };
    var S;
    try { S = lesen(roh); } catch (e) { return { status: 'unlesbar', S: neu(jetzt), roh: roh, grund: e.message }; }
    if (S.umgestellt) return { status: 'ok', S: S, roh: roh };
    try {
      kopieAblegen(store, roh);
      S.umgestellt = jetzt || Date.now();
      store.setItem(KEY, JSON.stringify(S));
    } catch (e) {
      delete S.umgestellt;
      return { status: 'alt', S: S, roh: roh };
    }
    return { status: 'umgestellt', S: S, roh: roh };
  }
  function neu(jetzt) { var S = K.normalisieren(null); S.umgestellt = jetzt || Date.now(); return S; }

  // Beiseitegelegter Stand (z. B. vor dem Beispielclub), der noch aus der alten Fassung stammen kann.
  function zurueckholen(store, roh, jetzt) {
    var S = lesen(roh);
    if (!S.umgestellt) { kopieAblegen(store, roh); S.umgestellt = jetzt || Date.now(); }
    return S;
  }
  function speichere(store, S) { try { store.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }

  root.KeglerSpeicher = { KEY: KEY, KOPIE: KOPIE, oeffne: oeffne, lesen: lesen, neu: neu, kopieAblegen: kopieAblegen, zurueckholen: zurueckholen, speichere: speichere };
})(typeof window !== 'undefined' ? window : globalThis);
