/* Bereich „Reisen“.
   erlebt: gemeinsame Reisen, neueste zuerst. kapitel = ids aus JOURNEY (daten/flandern.js).
   ideen:  mögliche nächste Ziele, die Sarah schon kennt (aus unserer Liste). Sie kann sie mit einem Herz markieren.
   Zukünftige, noch geheime Reisen stehen in daten/zukunft.js und erscheinen erst, wenn diese Datei sie enthält. */
window.REISEN = {
  erlebt: [
    {id:"flandern", titel:"Möwe fliegt nach Flandern", orte:"Gent · Brügge · Knokke", zeit:"13.–16. November 2026",
     text:"Dein Geburtstag in Gent, Van Eyck, The Cobbler, Brügge im Novembergrau, Sonnenuntergang in Knokke und die Steindusche im Jonojé.",
     cover:"img/so-03-rozenhoedkaai.jpg", kapitel:["fr","sa","so","kn","jn","mo"], programm:"flandern", farbe:"#ff2d87"},
    {id:"leiden", titel:"Mühle, Grachten, Dünen", orte:"Leiden · Katwijk", zeit:"September 2026",
     cover:"img/nl-05-leiden-muehle-kuss.jpg", kapitel:["x1"], farbe:"#00c2b8"},
    {id:"holland", titel:"Königspaar am Meer", orte:"Utrecht · Noordwijk · Den Haag", zeit:"29./30. August 2026",
     text:"Unsere erste Reise. Aus einer kleinen Datei namens „Wohin mit dir.html“ wurde ein 10-von-10-Wochenende.",
     cover:"img/nl-04-noordeinde-drink.jpg", kapitel:["x0"], farbe:"#e4ff1a"}
  ],
  ausfluege: [
    {id:"oktober", titel:"Hoch hinaus", orte:"Wasserschloss und Skisprungschanze", zeit:"Oktober 2026", cover:"img/ok-02-schanze-poster.jpg", kapitel:["x3"]},
    {id:"duisburg", titel:"Tiger & Turtle", orte:"Duisburg", zeit:"Herbst 2026", cover:"img/du-03-tiger-turtle-sonne.jpg", kapitel:["x2"]}
  ],
  ideen: [
    {id:"i-koeln", titel:"Köln: IKB 73", ort:"Köln", text:"Zusammen vor Yves Kleins Blau im Museum Ludwig. Dein Gutschein aus Türchen 2.", art:"Tagesausflug"},
    {id:"i-kueppersmuehle", titel:"Küppersmühle mit Gerhard Richter", ort:"Duisburg", text:"Gleich um die Ecke und doch nie zusammen dort gewesen. Gutschein aus Türchen 15.", art:"Nachmittag"},
    {id:"i-arnhem", titel:"The Church in Arnhem", ort:"Arnhem", text:"Steht auf unserer Liste für 2027.", art:"Abend oder Wochenende"},
    {id:"i-glow", titel:"GLOW in Eindhoven", ort:"Eindhoven", text:"Das Lichtfestival im November. Neon to the max.", art:"Abend oder Wochenende"},
    {id:"i-u2", titel:"U2, egal wo", ort:"Europa", text:"Wenn sie 2027 kommen, sind wir dabei.", art:"Konzertreise"}
  ]
};
