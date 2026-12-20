/* Zukünftige Reisen. Was hier steht, erscheint in der App unter Reisen › Als Nächstes,
   auf der Karte und auf der Startseite. Solange eine Reise geheim bleiben soll,
   darf sie NICHT in der veröffentlichten Fassung dieser Datei stehen (siehe Hinweis im Commit).
   ab: ISO-Datum, ab dem die Reise sichtbar wird (optional). ueberraschung:true = große Karte auf „Heute“. */
window.ZUKUNFT = [
  {id:"paris", ab:"2026-12-25", titel:"Möwe fliegt nach Paris", unter:"Ein langes Wochenende, mit dem Zug", ueberraschung:true,
   ort:{n:"Paris", lon:2.352, lat:48.857},
   text:"Kunst, die wir lieben, dein Blau aus Marrakesch, Pralinen mit Nuss, ein Cocktail für dich und Naturwein für mich. Vier Tage, keiner muss fahren, Sekt im Zug.",
   wann:[
     {id:"pfingsten", t:"Pfingsten 2027", d:"Fr 14. bis Di 18. Mai. Der Dienstag ist Pfingstferien, Paris im Mai, Sonnenuntergang gegen halb zehn."},
     {id:"april", t:"Ein Wochenende im April", d:"Fr 23. bis Mo 26. April. Ruhiger und noch nicht so voll."},
     {id:"herbst", t:"Zum Start der Herbstferien", d:"Fr 22. bis Di 26. Oktober. Goldenes Licht, kürzere Tage."}
   ],
   anreise:"Mit dem Eurostar ab Düsseldorf direkt zur Gare du Nord, rund 3 Stunden 45 Minuten.",
   ideen:[
     {gruppe:"Kunst", punkte:[
       {t:"Musée Yves Saint Laurent", d:"YSL und Pierre Bergé haben den Jardin Majorelle gerettet. Dort kommt dein Flurwand-Blau her."},
       {t:"Marcel Duchamp im Grand Palais", d:"Große Ausstellung im Frühjahr und Sommer 2027."},
       {t:"Fondation Louis Vuitton", d:"Frank Gehrys Glaswolke, ab April 2027 mit der Sammlung von The Broad. Viel Pop, viel Neon."},
       {t:"Monets Garten in Giverny", d:"Im Mai blüht alles. Eine knappe Stunde mit dem Zug."}]},
     {gruppe:"Viertel", punkte:[
       {t:"Montmartre am frühen Morgen", d:"Sacré-Cœur, bevor die Menschenmassen kommen, Gassen, Ateliers und das Gartencafé im Musée de la Vie Romantique."},
       {t:"Der Marais am Sonntag", d:"Die Läden haben offen, der älteste überdachte Markt der Stadt, Concept Stores."},
       {t:"Die Seine zum Sonnenuntergang", d:"Mit dem Boot unter den Brücken durch, danach glitzert der Eiffelturm."},
       {t:"Paris von oben", d:"Die Dachterrasse der Galeries Lafayette, wie der Belfried in Gent."}]},
     {gruppe:"Süßes, Wein und Cocktails", punkte:[
       {t:"Pralinen mit Nuss", d:"Jacques Genin im Marais, Praliné vom Feinsten."},
       {t:"Flan pâtissier", d:"Das Pariser Puddingteilchen. Die Sarahsani Tortenmanufaktur bekommt Konkurrenz."},
       {t:"Little Red Door", d:"Eine der besten Cocktailbars der Welt, hinter einer kleinen roten Tür."},
       {t:"Naturwein am Canal Saint-Martin", d:"Kleine Bistros, in denen man den Wein aus dem Regal wählt."}]}
   ]}
];
