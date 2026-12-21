/* Bereich „Wir“ und „Brief“: Gutscheine, unsere Liste, Briefe.
   Neue Einträge einfach ergänzen. ab: ISO-Datum, ab dem etwas sichtbar ist (optional). */
window.WIR = {
  /* WhatsApp-Nummer von Alexander im Format 49171…, leer = Sarah wählt den Kontakt selbst. */
  whatsapp: ["5","444","714","727","194"].join("").split("").reverse().join(""), // Alexanders Nummer, international ohne +; zerlegt gegen einfache Nummern-Sammler

  gutscheine: [
    {id:"g-ikb",    tuer:2,  titel:"Zusammen vor IKB 73",   text:"Wir fahren nach Köln ins Museum Ludwig und stehen zusammen vor Yves Kleins Blau. Das Ticket für zwei gilt.", farbe:"#002fa7"},
    {id:"g-pudding",tuer:4,  titel:"Puddingteilchen",       text:"Ich backe dir Puddingteilchen. Ergebnis ohne Gewähr.", farbe:"#e4ff1a"},
    {id:"g-sterne", tuer:5,  titel:"Sterne durchs Dachfenster", text:"Die nächste klare Nacht: Decke, Dachfenster, Sterne. Und reden, bis einer einschläft.", farbe:"#00c2b8"},
    {id:"g-tanz",   tuer:7,  titel:"Just the Two of Us",    text:"Ein Abend: das Lied, wir beide, und wir tanzen im Wohnzimmer.", farbe:"#ff2d87"},
    {id:"g-pommes", tuer:8,  titel:"Couchabend mit Pommes", text:"Luft und Liebe gibt es gratis dazu.", farbe:"#ff7a1a"},
    {id:"g-sushi",  tuer:12, titel:"Sushi ohne Chichi",     text:"Ein Sushi-Abend, vegetarisch: Gurke, Avocado, Paprika.", farbe:"#b6ff3b"},
    {id:"g-richter",tuer:15, titel:"Küppersmühle zu zweit", text:"Die Küppersmühle in Duisburg, diesmal zusammen und mit Gerhard Richter.", farbe:"#e4ff1a"},
    {id:"g-zettel", tuer:18, titel:"Grüner Zettel",         text:"Heute Abend koche ich. Du legst die Füße hoch und suchst nur den Wein aus. Einlösbar sofort.", farbe:"#2f9e5b"}
  ],

  liste: {
    titel: "Unsere Liste für 2027",
    text: "Aus Türchen 23. Was fehlt noch? Schreib es mir.",
    punkte: [
      {id:"l-u2",     text:"U2 im Sommer 2027, wenn sie kommen. „Ich bin dabei, egal wo.“"},
      {id:"l-glow",   text:"GLOW in Eindhoven"},
      {id:"l-church", text:"The Church in Arnhem"},
      {id:"l-sterne", text:"Sterne unterm Dachfenster"},
      {id:"l-4blocks",text:"4 Blocks zusammen"},
      {id:"l-golf",   text:"Einmal mit auf den Golfplatz"},
      {id:"l-paar",   text:"Unsere Pärchen-To-do-Liste, ein paar Schritte haben wir ja schon übersprungen"},
      {id:"l-knokke", text:"Irgendwann als älteres Pärchen beim Sonntagsessen in Knokke"}
    ]
  },

  /* Briefe: neuester zuerst. tuer: Text kommt aus einem Türchen. */
  briefe: [
    {id:"b-heiligabend-2026", datum:"2026-12-24", titel:"Heiligabend 2026", ab:"2026-12-24", tuer:24},
    {id:"b-geburtstag-2026", datum:"2026-11-14", titel:"Zum 49. Geburtstag", ab:"2026-11-14",
     anrede:"Liebe kleine Möwe,",
     absaetze:[
      "wir haben das Kosenamen-Spiel oft genug gespielt, um zu wissen: Die üblichen Namen passen nicht zu uns. Möwe trifft es am besten, Honey auch. Zu einem Lebensweg wie unserem gehören eben eigene Namen.",
      "Angefangen hat alles auf dem Feierabendmarkt in Dinslaken. Wir dachten, wir wüssten schon ein bisschen voneinander, und waren dann überrascht, wie viel Charakter und Tiefe hinter der Fassade des anderen steckt. Seitdem ging es schnell: spontane Städtereisen durch Holland, jetzt Belgien, und immer die Zeit füreinander.",
      "Ich mag unser Leben in allen Größen: Ausmisten und Sperrmüll, tiefe Gespräche über alles Mögliche, unser Spiel, uns Geschichten zu erzählen, gern auch zum zweiten oder dritten Mal. Ich mag unseren gemeinsamen Humor und dass wir trotzdem ganz verschiedene Interessen haben, digitale und sehr analoge. Genau so ergänzen wir uns.",
      "Ich bin glücklich, dich auf diese andere Weise kennengelernt zu haben, und freue mich auf die nächsten Jahre und Jahrzehnte mit dir, ab sofort. Möge dieses Wochenende ein weiteres Puzzlestück für unsere Zukunft sein und eine kleine Flucht aus dem Alltag, die du von der ersten bis zur letzten Minute genießt."],
     gruss:"Alles Gute zum 49., Honey.\nDein Alexander"}
  ]
};
