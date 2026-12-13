/* Randnotiz · Beispieldaten (frei erfunden, keine echten Schülerdaten). */
var RN_OPERATOREN = {
  darstellen: { afb: 'I', text: 'Sachverhalte strukturiert und zusammenhängend wiedergeben.' },
  beschreiben: { afb: 'I', text: 'Sachverhalte in ihren wesentlichen Merkmalen mit eigenen Worten wiedergeben.' },
  wiedergeben: { afb: 'I', text: 'Inhalte, Aussagen oder Argumente eines Textes mit eigenen Worten strukturiert darlegen.' },
  erläutern: { afb: 'II', text: 'Sachverhalte mithilfe von Theorien oder Modellen in Zusammenhänge einordnen und verständlich machen.' },
  analysieren: { afb: 'II', text: 'Materialien oder Sachverhalte kriteriengeleitet erschließen und strukturiert darstellen.' },
  vergleichen: { afb: 'II', text: 'Gemeinsamkeiten und Unterschiede kriterienorientiert herausarbeiten.' },
  'in Beziehung setzen': { afb: 'II', text: 'Zusammenhänge zwischen Sachverhalten oder Theorien kriterienorientiert herstellen.' },
  erörtern: { afb: 'III', text: 'Eine These oder Problemstellung durch Pro- und Contra-Argumente prüfen und ein begründetes Urteil formulieren.' },
  beurteilen: { afb: 'III', text: 'Zu einem Sachverhalt ein selbstständiges, begründetes Sachurteil formulieren.' },
  bewerten: { afb: 'III', text: 'Ein begründetes Werturteil unter Offenlegung der Maßstäbe formulieren.' },
  'Stellung nehmen': { afb: 'III', text: 'Ein begründetes Urteil mit eigener Position formulieren.' },
  entwickeln: { afb: 'III', text: 'Zu einem Sachverhalt ein begründetes Konzept oder eine Lösung entwerfen.' }
};

/* Wörter, an denen ein abwägendes Urteil zu erkennen ist (nur Hinweis, keine Bewertung). */
var RN_URTEILSMARKER = ['insgesamt', 'fazit', 'abschließend', 'daher', 'deshalb', 'meiner meinung', 'ich halte', 'sinnvoll', 'problematisch', 'kritisch', 'positiv', 'negativ', 'angemessen', 'hingegen', 'einerseits', 'andererseits', 'sollten', 'besser wäre'];

function rnBeispielKlausur() {
  return {
    id: 'k-demo-1',
    titel: 'Identität im Jugendalter (Erikson)',
    kurs: 'Q1', kursart: 'GK', regelwerk: 'KLP 2013', datum: '2026-12-10', demo: true,
    material: 'Lena (16) besucht die Q1. Seit einigen Monaten färbt sie ihre Haare ständig neu, hat ihren Freundeskreis gewechselt und ihren langjährigen Wunsch, Ärztin zu werden, aufgegeben. Stattdessen überlegt sie, nach dem Abitur ein Jahr durch Südamerika zu reisen oder eine Ausbildung als Tätowiererin zu machen. Ihre Eltern reagieren besorgt: Der Vater verbietet ihr, abends auszugehen, „bis sie wieder vernünftig ist“. Die Mutter drängt sie zu einem Praktikum im Krankenhaus, „damit sie wieder weiß, was sie will“. Lena fühlt sich unverstanden: „Ich weiß selbst nicht, wer ich bin – aber ihr wisst es bestimmt auch nicht.“',
    aufgaben: [
      { id: 'a1', nr: 1, operator: 'darstellen', text: 'Stellen Sie die Situation Lenas dar.', kriterien: [
        { id: 'k1', text: 'stellt Lenas Verhaltensänderungen dar (Aussehen, Freundeskreis, Berufswunsch).', max: 8, stichworte: ['haare', 'freundeskreis', 'freunde', 'ärztin', 'berufswunsch', 'aussehen'], erwartung: ["Haare ständig neu gefärbt", "neuer Freundeskreis", "Berufswunsch Ärztin aufgegeben, jetzt Tätowiererin oder Musikerin"] },
        { id: 'k2', text: 'beschreibt die Reaktionen der Eltern (Ausgehverbot, Praktikum).', max: 6, stichworte: ['vater', 'mutter', 'verbiet', 'verbot', 'praktikum'], erwartung: ["Vater: Ausgehverbot am Wochenende", "Mutter: drängt auf Praktikum im Krankenhaus"] },
        { id: 'k3', text: 'gibt Lenas Selbstaussage und ihr Erleben wieder.', max: 6, stichworte: ['unverstanden', 'wer ich bin', 'weiß selbst nicht'], erwartung: ["fühlt sich unverstanden", "weiß selbst nicht, wer sie ist"] },
        { id: 'k4', text: 'erfüllt ein weiteres aufgabenbezogenes Kriterium.', max: 2, stichworte: [], zusatz: true }
      ]},
      { id: 'a2', nr: 2, operator: 'erläutern', text: 'Erläutern Sie Lenas Situation mithilfe des Modells der psychosozialen Entwicklung nach Erikson.', kriterien: [
        { id: 'k5', text: 'stellt Eriksons Modell in Grundzügen dar (Stufen, psychosoziale Krise, Bewältigung).', max: 8, stichworte: ['stufe', 'krise', 'phase', 'acht', 'bewältig'], erwartung: ["acht Stufen über die Lebensspanne", "je Stufe eine psychosoziale Krise mit zwei Polen", "Bewältigung als Grundlage der nächsten Stufe"] },
        { id: 'k6', text: 'ordnet Lena der Stufe „Identität vs. Identitätsdiffusion“ zu.', max: 8, stichworte: ['identitätsdiffusion', 'diffusion', 'identität', 'adoleszenz', 'jugendalter'], erwartung: ["Stufe 5: Identität vs. Identitätsdiffusion", "typisch für das Jugendalter"] },
        { id: 'k7', text: 'erläutert Lenas Verhalten als Erprobung von Rollen im psychosozialen Moratorium.', max: 10, stichworte: ['moratorium', 'rollen', 'ausprobier', 'erprob', 'experiment'], erwartung: ["psychosoziales Moratorium als gesellschaftlich gewährte Schonzeit", "Haarfarbe, Freunde, Berufsideen als Rollenerprobung", "Erprobung ist entwicklungsnotwendig, kein Fehlverhalten"] },
        { id: 'k8', text: 'bezieht Lenas Selbstaussage auf die Gefahr der Identitätsdiffusion.', max: 6, stichworte: ['wer ich bin', 'weiß selbst nicht', 'diffus', 'orientierungslos'], erwartung: ["Selbstaussage als Zeichen der Krise", "Gefahr der Diffusion, wenn keine Festlegung gelingt"] },
        { id: 'k9', text: 'erfüllt ein weiteres aufgabenbezogenes Kriterium.', max: 2, stichworte: [], zusatz: true }
      ]},
      { id: 'a3', nr: 3, operator: 'beurteilen', text: 'Beurteilen Sie die Reaktionen der Eltern aus Sicht der Theorie Eriksons.', kriterien: [
        { id: 'k10', text: 'beurteilt das Ausgehverbot des Vaters als Einschränkung des Moratoriums.', max: 9, stichworte: ['ausgehverbot', 'verbot', 'vater', 'einschränk'], erwartung: ["Verbot nimmt Erprobungsräume", "Krise wird nicht bearbeitet", "berechtigte Sorge der Eltern abwägen"] },
        { id: 'k11', text: 'beurteilt das Drängen der Mutter (Gefahr einer übernommenen Identität).', max: 9, stichworte: ['mutter', 'praktikum', 'übernommen', 'vorgegeben', 'festleg'], erwartung: ["Druck zur frühen Festlegung", "Gefahr einer übernommenen Identität"] },
        { id: 'k12', text: 'entwickelt ein begründetes Gesamturteil, ggf. mit Handlungsalternativen der Eltern.', max: 10, stichworte: ['insgesamt', 'fazit', 'abschließend', 'sollten', 'besser wäre'], erwartung: ["abwägendes Gesamturteil", "Alternativen: Gespräch, begleitete Freiräume"] },
        { id: 'k13', text: 'erfüllt ein weiteres aufgabenbezogenes Kriterium.', max: 2, stichworte: [], zusatz: true }
      ]}
    ],
    darstellung: [
      { id: 'd1', text: 'strukturiert die Darstellung schlüssig und gedanklich klar.', max: 5 },
      { id: 'd2', text: 'bezieht beschreibende, deutende und wertende Aussagen schlüssig aufeinander.', max: 4 },
      { id: 'd3', text: 'belegt Aussagen durch angemessene Verweise auf das Material.', max: 3 },
      { id: 'd4', text: 'verwendet die Fachsprache angemessen.', max: 4 },
      { id: 'd5', text: 'formuliert sprachlich und stilistisch angemessen.', max: 4 }
    ],
    schueler: [
      { id: 's1', kuerzel: 'S01', unsicher: ['Moratoriums', 'Tätowiererin'], antworten: {
        a1: 'Im Material wird die 16-jährige Lena beschrieben, die die Q1 besucht. Sie verändert seit Monaten ihr Aussehen, indem sie ihre Haare immer wieder neu färbt. Außerdem hat sie ihren Freundeskreis gewechselt und ihren früheren Berufswunsch, Ärztin zu werden, aufgegeben. Nun denkt sie über eine Reise nach Südamerika oder eine Ausbildung als Tätowiererin nach. Ihre Eltern sind besorgt. Der Vater verbietet ihr, abends auszugehen, die Mutter drängt sie zu einem Praktikum im Krankenhaus. Lena fühlt sich unverstanden und sagt, sie wisse selbst nicht, wer sie ist.',
        a2: 'Erikson beschreibt die Entwicklung in acht Stufen. Auf jeder Stufe steht eine psychosoziale Krise, die bewältigt werden muss, damit eine gesunde Persönlichkeit entsteht. Lena befindet sich in der fünften Stufe, Identität gegen Identitätsdiffusion, die das Jugendalter kennzeichnet. In dieser Phase fragen Jugendliche, wer sie sind und wer sie sein wollen. Die Gesellschaft gewährt ihnen dafür ein psychosoziales Moratorium, also eine Schonzeit, in der sie Rollen ausprobieren dürfen, ohne sich endgültig festzulegen. Lenas Haarfarben, der neue Freundeskreis und die wechselnden Berufsideen lassen sich als solches Erproben von Rollen verstehen. Ihre Aussage „Ich weiß selbst nicht, wer ich bin“ zeigt aber auch die Gefahr der Identitätsdiffusion, wenn sie keine stabile Orientierung findet.',
        a3: 'Das Ausgehverbot des Vaters ist aus Sicht Eriksons problematisch, weil es Lena das Moratorium nimmt. Sie kann neue Rollen nicht mehr ausprobieren, was die Krise eher verschärft. Auch das Drängen der Mutter ist kritisch zu sehen: Wenn Lena das Praktikum nur macht, um den Eltern zu gefallen, droht eine übernommene Identität, die nicht aus eigener Auseinandersetzung entsteht. Positiv ist allerdings, dass beide Eltern Interesse an Lena zeigen. Insgesamt halte ich die Reaktionen für wenig hilfreich. Besser wäre es, wenn die Eltern Lena Freiräume lassen, mit ihr im Gespräch bleiben und Orientierung anbieten, statt Vorgaben zu machen.'
      }},
      { id: 's2', kuerzel: 'S02', unsicher: ['Diffusion', 'Krankenhaus'], antworten: {
        a1: 'Lena ist 16 und hat sich in letzter Zeit stark verändert. Sie färbt sich die Haare und hat neue Freunde. Ärztin will sie nicht mehr werden, lieber reisen. Ihre Eltern finden das nicht gut und machen sich Sorgen. Die Mutter will, dass sie ein Praktikum im Krankenhaus macht.',
        a2: 'Nach Erikson gibt es verschiedene Phasen im Leben. Lena ist in der Phase Identität gegen Identitätsdiffusion, weil sie Jugendliche ist. In dieser Phase muss man herausfinden, wer man ist. Lena probiert verschiedene Dinge aus, zum Beispiel neue Haarfarben und neue Freunde. Das ist normal für ihr Alter. Wenn sie es nicht schafft, eine Identität zu finden, kommt es zur Diffusion.',
        a3: 'Der Vater verbietet Lena auszugehen. Das ist nicht gut, weil sie dann nichts mehr ausprobieren kann. Die Mutter will, dass Lena ein Praktikum macht. Das ist eigentlich eine gute Idee, weil sie dann sieht, ob ihr der Beruf gefällt. Die Eltern sollten mehr mit Lena reden.'
      }},
      { id: 's3', kuerzel: 'S03', unsicher: ['vernünftig', 'Südamerika'], antworten: {
        a1: 'In dem Text geht es um Lena. Sie färbt ihre Haare, hat andere Freunde und möchte nicht mehr Ärztin werden, sondern vielleicht nach Südamerika. Der Vater sagt, sie darf abends nicht mehr raus, bis sie wieder vernünftig ist. Die Mutter möchte ein Praktikum. Lena sagt, dass sie nicht weiß, wer sie ist.',
        a2: 'Erikson hat ein Modell mit Stufen entwickelt. Lena ist in der Pubertät und hat deshalb Probleme mit ihren Eltern. Sie weiß nicht, was sie will, und ändert oft ihre Meinung. Das ist typisch für Jugendliche.',
        a3: 'Der Vater verbietet ihr das Ausgehen und die Mutter will ein Praktikum. Lena ist darüber traurig, weil sie sich nicht verstanden fühlt. Die Eltern machen sich Sorgen um ihre Tochter, weil sie sich so verändert hat.'
      }}
    ]
  };
}
