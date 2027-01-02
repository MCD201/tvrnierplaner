export default {
  name: "Name der Liga",
  notFound: "Diese Liga gibt es in diesem Browser nicht.",
  needsPlan: "Dafür braucht es zuerst einen Terminplan.",
  toPlan: "Zum Terminplan",
  list: {
    create: "Neue Liga",
    kind: "Liga",
    notPlanned: "noch kein Terminplan",
    deleteTitle: "Liga löschen?"
  },
  tabs: {
    teams: "Liga und Teams",
    rules: "Regeln",
    schedule: "Terminplan",
    matches: "Spiele",
    table: "Tabelle",
    playoffs: "Play-offs",
    prints: "Druck"
  },
  season: {
    heading: "Saison",
    from: "Erster Tag",
    to: "Letzter Tag",
    secondLeg: "Mit Rückrunde",
    blocked: "Spielfreie Zeiten der Liga",
    blockedHint: "zum Beispiel Ferien und Feiertage"
  },
  blocked: {
    from: "Von",
    to: "Bis",
    add: "Sperren",
    addHint: "Für einen einzelnen Tag genügt „Von“.",
    remove: "Sperre {range} entfernen",
    range: "{from} bis {to}",
    count: "1 Sperre | {n} Sperren"
  },
  venues: {
    heading: "Hallen und Plätze",
    hint: "Spielen mehrere Teams in derselben Halle, lege sie nur einmal an.",
    empty: "Noch keine Halle angelegt.",
    add: "Halle anlegen",
    edit: "Halle bearbeiten",
    name: "Name",
    address: "Adresse",
    fields: "Spiele gleichzeitig",
    fieldCount: "1 Spiel gleichzeitig | {n} Spiele gleichzeitig",
    blocked: "Sperrtermine der Halle",
    remove: "Halle löschen",
    inUse: "Wird noch benutzt von: {teams}"
  },
  teams: {
    hint: "Jedes Team braucht eine Halle und mindestens eine Heimzeit.",
    locked:
      "Der Terminplan steht. Teams kannst du erst nach dem Verwerfen des Plans ergänzen oder entfernen, alles andere weiter ändern. Ein Rückzug ist jederzeit möglich.",
    edit: "Team bearbeiten",
    name: "Name des Teams",
    venue: "Halle",
    newVenue: "Neue Halle",
    newVenueName: "Name der neuen Halle",
    homeTimes: "Heimzeiten",
    homeTimesHint: "An welchen Wochentagen und Uhrzeiten Heimspiele beginnen.",
    weekday: "Wochentag",
    start: "Beginn",
    addHomeTime: "Heimzeit ergänzen",
    removeHomeTime: "Heimzeit entfernen",
    blocked: "Sperrtermine des Teams",
    remove: "Team entfernen",
    noVenue: "keine Halle",
    noHomeTime: "keine Heimzeit",
    save: "Speichern"
  },
  rules: {
    mode: "Spielweise",
    teamMatch: "Mannschaftskampf",
    minutes: "Hallenzeit in Minuten",
    minutesHint:
      "Die Hallenzeit gilt vom Spielbeginn, bis das nächste Spiel auf demselben Feld beginnen kann.",
    tooLong:
      "{sets} x {setMinutes} Minuten passen nicht in {minutes} Minuten Hallenzeit.",
    sportHint:
      "Ein Wechsel setzt Spielweise und Tabellenregeln auf die Vorlage der Sportart zurück.",
    locked:
      "Die Spielweise ist fest, sobald Ergebnisse eingetragen sind. Die Hallenzeit und die Tabellenregeln lassen sich weiter ändern.",
    table: "Tabellenregeln"
  },
  issues: {
    tooFewTeams: "Es braucht mindestens zwei Teams.",
    noSeason: "Erster und letzter Tag der Saison fehlen.",
    badSeason: "Der letzte Tag der Saison liegt vor dem ersten.",
    noRoom:
      "Die Play-offs brauchen mehr Wochen, als die Saison hat. Verlängere die Saison oder ändere die Play-offs.",
    longSeason: "Die Saison ist länger als 400 Tage. Stimmt die Jahreszahl?",
    sameName: "Name doppelt vergeben: {teams}",
    noVenue: "Halle fehlt: {teams}",
    noHomeTime: "Heimzeit fehlt: {teams}"
  },
  schedule: {
    heading: "Terminplan",
    missing: "Vor dem Terminplan fehlt noch etwas:",
    toTeams: "Zu Liga und Teams",
    needed: "Spieltage",
    weeks: "Bespielbare Wochen",
    weeksOk: "Die Wochen reichen für höchstens ein Spiel pro Team und Woche.",
    venueShort:
      "{venue} reicht nicht: {needed} Heimspiele, aber nur {available} mögliche Termine. Ergänze Heimzeiten, sonst bleiben Spiele ohne Termin.",
    weeksShort:
      "Es gibt weniger Wochen als Spieltage. Einige Teams spielen deshalb zweimal in einer Woche, oder Spiele bleiben ohne Termin.",
    create: "Terminplan erstellen",
    recreate: "Neu erstellen",
    recreateTitle: "Terminplan neu erstellen?",
    recreateText:
      "Alle Termine werden neu vergeben, auch von Hand geänderte. Mit „Rückgängig“ kommt der alte Plan zurück.",
    discard: "Plan verwerfen",
    discardTitle: "Terminplan verwerfen?",
    discardText:
      "Alle Spiele und Termine werden entfernt. Mit „Rückgängig“ kommen sie zurück.",
    locked:
      "Die Saison läuft, deshalb lässt sich der Plan nicht mehr neu erstellen. Einzelne Termine kannst du weiter ändern.",
    first: "Erstes Spiel",
    last: "Letztes Spiel",
    freeWeeks: "Wochen ohne Spiel",
    doubleWeeks: "Zweimal pro Woche",
    longestRun: "Längste Heim- oder Auswärtsserie",
    problems:
      "Ein Punkt im Terminplan passt nicht: | {n} Punkte im Terminplan passen nicht:",
    more: "und 1 weiterer | und {n} weitere",
    hint: "Ein Spiel anklicken, um den Termin zu ändern.",
    round: "Spieltag {n}",
    idle: "Spielfrei: {teams}",
    noDate: "ohne Termin",
    team: "Team"
  },
  problem: {
    of: "Spiel {n}, {home} gegen {away}: {text}",
    noDate:
      "Kein Termin gefunden. Von {total} Heimzeiten sind {blocked} gesperrt und {taken} belegt.",
    noPlayoffDate:
      "Kein Termin gefunden. Verlängere die Saison auf der Seite „Liga und Teams“ oder trage den Termin von Hand ein.",
    noDateFree: "Hat noch keinen Termin.",
    outsideSeason: "Liegt außerhalb der Saison.",
    leagueBlocked: "Liegt in einer spielfreien Zeit der Liga.",
    venueBlocked: "Die Halle ist gesperrt.",
    homeBlocked: "Das Heimteam ist gesperrt.",
    awayBlocked: "Das Auswärtsteam ist gesperrt.",
    sameDay: "Eines der Teams spielt an diesem Tag schon.",
    wrongOrder:
      "Liegt vor einem früheren oder nach einem späteren Play-off-Spiel.",
    venueFull: "Die Halle ist zu dieser Zeit belegt."
  },
  appointment: {
    date: "Datum",
    start: "Beginn",
    offHome: "Das ist keine eingetragene Heimzeit von {team}.",
    fits: "Der Termin passt.",
    none: "Ohne Datum hat das Spiel keinen Termin.",
    asMove: "Als Verlegung kennzeichnen",
    asMoveHint:
      "Der ursprüngliche Termin {date} bleibt dann in Spielplan und Druck sichtbar.",
    suggestions: "Freie Termine",
    noSuggestions:
      "Bis zum Saisonende ist keine Heimzeit für beide Teams und die Halle frei. Ein Termin außerhalb der Heimzeiten lässt sich oben eintragen.",
    sameWeek: "zweites Spiel in der Woche: {teams}",
    shortRest: "weniger als zwei freie Tage: {teams}",
    remove: "Termin entfernen",
    save: "Übernehmen",
    change: "Termin ändern, Spiel {n}"
  },
  status: {
    forfeit: "kampflos",
    void: "entfällt",
    moved: "verlegt, vorher {date}"
  },
  forfeit: {
    heading: "Nicht angetreten:",
    awarded: "Kampflos für {team} gewertet ({score}).",
    undo: "Wertung aufheben"
  },
  penalty: {
    heading: "Punktabzug",
    points: "Punkte",
    count: "1 Punkt | {n} Punkte",
    reason: "Begründung",
    reasonHint: "Steht unter der Tabelle",
    save: "Punkte abziehen",
    remove: "Punktabzug für {team} löschen",
    note: "Punktabzug {team}: {points}, {reason}",
    ignored: "Punktabzüge zählen nur in der Gesamttabelle."
  },
  withdraw: {
    action: "Team zurückziehen",
    title: "{team} zieht sich zurück",
    beforeStart:
      "Es ist noch nichts gespielt. Soll der Terminplan ohne das Team neu entstehen, verwirf ihn und entferne das Team. Hier bleiben alle anderen Termine unverändert.",
    played: "Das Team hat {played} von {total} Spielen bestritten.",
    kinds: {
      void: "Kein Spiel des Teams zählt, auch die gespielten nicht.",
      lost: "Gespielte Spiele zählen weiter, offene gewinnt der Gegner kampflos."
    },
    suggested: "(Vorschlag)",
    effect:
      "Das Team steht danach am Ende der Tabelle. Seine offenen Termine werden frei. In den Play-offs kommt sein Gegner weiter.",
    confirm: "Rückzug eintragen",
    reinstate: "Rückzug aufheben",
    out: "zurückgezogen"
  },
  table: {
    side: "Ausschnitt der Tabelle",
    all: "Gesamt",
    home: "Heim",
    away: "Auswärts",
    title: {
      all: "Tabelle",
      home: "Heimtabelle",
      away: "Auswärtstabelle"
    },
    until: "Stand",
    now: "Aktuell"
  },
  stats: {
    heading: "Statistiken",
    scope:
      "Aktueller Stand der Hauptrunde, ohne Play-offs. Kampflose Spiele zählen nur bei Siegen und Punkten.",
    form: {
      heading: "Form und Serien",
      caption: "Die letzten Spiele und die längsten Siegesserien",
      last: "Letzte 5 Spiele",
      current: "Aktuelle Serie",
      longest: "Längste Siegesserie",
      short: { win: "S", draw: "U", loss: "N" },
      run: {
        win: "1 Sieg | {count} Siege",
        draw: "1 Unentschieden | {count} Unentschieden",
        loss: "1 Niederlage | {count} Niederlagen"
      },
      note: "Nach Datum geordnet, das jüngste Spiel steht rechts."
    },
    sides: {
      heading: "Heim und auswärts",
      caption: "Siegquote und Punkte je Spiel im Vergleich",
      winRate: "Siegquote",
      points: "Punkte je Spiel",
      league:
        "In der ganzen Liga gewinnt das Heimteam {home} der gespielten Spiele, das Gastteam {away}.",
      note: "Punktabzüge sind nicht eingerechnet."
    },
    attack: {
      heading: "Angriff und Abwehr",
      caption: "Durchschnitt erzielt und zugelassen, mit Rangfolge",
      scored: "Erzielt",
      conceded: "Zugelassen",
      diff: "Differenz",
      perGame: "{unit} je Spiel, ohne Verlängerung und Entscheidung.",
      perSet: "{unit} je Satz."
    },
    strength: {
      heading: "Stärke und Restprogramm",
      caption: "Geschätzte Stärke und wie schwer die restlichen Gegner sind",
      rating: "Stärke",
      open: "Offene Spiele",
      openHome: "davon heim",
      opponents: "Stärke der Gegner",
      note: "Stärke: geschätzte Chance, gegen ein mittelstarkes Team zu gewinnen, ohne Heimvorteil. Ein Unentschieden zählt halb. Die letzte Spalte ist der Durchschnitt der restlichen Gegner, ein hoher Wert bedeutet ein schweres Restprogramm."
    },
    course: {
      heading: "Verlauf der Plätze",
      caption: "Tabellenplatz nach jedem Spieltag",
      place: "Platz {n}",
      after: "nach Spieltag {n}",
      asTable: "Als Tabelle zeigen",
      label: "{team}, Plätze nach jedem Spieltag: {places}",
      note: "Ein Klick auf einen Namen oder eine Linie hebt das Team hervor. Nachgeholte Spiele zählen zu ihrem ursprünglichen Spieltag, Punktabzüge von Anfang an.",
      printNote:
        "Oben ist Platz 1, von links nach rechts folgen die Spieltage. Grau sind die übrigen Teams."
    },
    cross: {
      heading: "Kreuztabelle",
      caption: "Alle Ergebnisse auf einen Blick",
      corner: "Heim / Gast",
      note: "Zeile: Heimteam, Spalte: Gastteam, Nummern nach Tabellenplatz. Heimsiege sind fett. Ein * steht für kampflos."
    },
    records: {
      heading: "Rekorde",
      caption: "Höchster Sieg, knappster Sieg und mehr",
      highest: "Höchster Sieg",
      closest: "Knappster Sieg",
      most: "Meiste {unit} in einem Spiel: {total}",
      more: "und ein weiteres Spiel | und {count} weitere Spiele"
    },
    spread: {
      heading: "Verteilung der Ergebnisse",
      caption: "Wie oft welches Ergebnis vorkam",
      home: "Heimsieg",
      draw: "Unentschieden",
      away: "Auswärtssieg",
      forfeits:
        "Ein kampfloses Spiel ist nicht mitgezählt. | {count} kampflose Spiele sind nicht mitgezählt."
    }
  },
  chances: {
    column: "Play-offs",
    title: "Wahrscheinlichkeit, in die Play-offs zu kommen",
    percent: "{value} %",
    low: "< 1 %",
    high: "> 99 %",
    note: "Play-offs: geschätzte Wahrscheinlichkeit aus Tabelle, Restprogramm, Höhe der bisherigen Ergebnisse und Heimvorteil. Mit 0 % oder 100 % steht es rechnerisch fest."
  },
  playoffs: {
    enable: "Nach der Hauptrunde Play-offs spielen",
    size: "Teilnehmer",
    teams: "{n} Teams",
    rounds: ["Finale", "Halbfinale", "Viertelfinale"],
    winnerOf: ["", "Sieger Halbfinale {n}", "Sieger Viertelfinale {n}"],
    formats: {
      single: "Ein Spiel",
      twoLegs: "Hin- und Rückspiel",
      bestOf3: "Serie, 2 Siege nötig",
      bestOf5: "Serie, 3 Siege nötig"
    },
    homeHint:
      "Das besser platzierte Team hat Heimrecht: im einzelnen Spiel, im Rückspiel und im ersten und letzten Spiel einer Serie.",
    weeks: "die letzte Woche | die letzten {n} Wochen",
    reserved:
      "Der Terminplan hält dafür {weeks} der Saison frei, vom {from} bis {to}.",
    overlap:
      "In dieser Zeit liegen schon Spiele der Hauptrunde. Verlängere die Saison auf der Seite „Liga und Teams“, oder erstelle den Terminplan neu, solange es keine Ergebnisse gibt.",
    pairs: "Erste Runde",
    noResults:
      "Die Paarungen ergeben sich aus der Tabelle. Dafür fehlen noch Ergebnisse.",
    preview:
      "Nach heutigem Stand, ein Spiel der Hauptrunde ist noch offen. | Nach heutigem Stand, {n} Spiele der Hauptrunde sind noch offen.",
    ready: "Die Hauptrunde ist gespielt, die Teilnehmer stehen fest.",
    openTie:
      "Unter den Teilnehmern steht es noch gleich, ein Spiel der Hauptrunde ist offen. | Unter den Teilnehmern steht es noch gleich, {n} Spiele der Hauptrunde sind offen.",
    tie: "Unter den Teilnehmern steht es gleich. Trage zuerst auf der Seite „Tabelle“ das Los ein.",
    tooFewTeams: "Für diese Größe sind nicht genug Teams in der Liga.",
    start: "Play-offs starten",
    startTitle: "Play-offs jetzt starten?",
    startOpen:
      "Ein Spiel der Hauptrunde ist noch offen. Die Teilnehmer werden nach der heutigen Tabelle festgelegt. | {n} Spiele der Hauptrunde sind noch offen. Die Teilnehmer werden nach der heutigen Tabelle festgelegt.",
    changed:
      "Nach der heutigen Tabelle wären andere Teams oder Plätze dabei als beim Start der Play-offs. Die Paarungen bleiben, bis du die Play-offs zurücksetzt und neu startest.",
    champion: "{team} gewinnt die Play-offs",
    leg: { first: "Hinspiel", second: "Rückspiel" },
    game: "{n}. Spiel",
    ifNeeded: "{game}, falls nötig",
    enter: "Ergebnis",
    unit: { wins: "Siege", total: "gesamt", points: "Tabellenpunkte" },
    tied: "Nach Hin- und Rückspiel steht es gleich. Es braucht eine Entscheidung im Rückspiel.",
    decided: "Entscheidung im Rückspiel: {score} für {team}",
    enterDecider: "Entscheidung eintragen",
    changeDecider: "Ändern",
    deciderTitle: "Entscheidung im Rückspiel",
    deciderHint:
      "Zum Beispiel Verlängerung, Siebenmeterschießen oder ein zusätzlicher Satz. Das Ergebnis des Rückspiels bleibt unverändert.",
    deciderTied: "Die Entscheidung darf nicht gleich ausgehen.",
    reset: "Play-offs zurücksetzen",
    resetTitle: "Play-offs zurücksetzen?",
    resetText:
      "Alle Paarungen, Termine und Ergebnisse der Play-offs werden entfernt. Mit „Rückgängig“ kommen sie zurück.",
    refused:
      "Nicht gespeichert: Dadurch würden in der nächsten Runde andere Teams antreten, dort gibt es aber schon Ergebnisse. Lösche zuerst diese."
  },
  calendar: {
    heading: "Kalenderdatei",
    hint: "Die Spiele zum Einlesen in den Kalender auf Handy oder Computer. Nach einer Verlegung eine neue Datei weitergeben. Spiele ohne Termin fehlen darin.",
    for: "Spiele von",
    all: "Ganze Liga",
    save: "Kalenderdatei speichern"
  },
  prints: {
    withChances: "Mit Wahrscheinlichkeit für die Play-offs",
    withSides: "Mit Heim- und Auswärtstabelle",
    plan: "Spielplan",
    stats: "Statistik",
    playoffs: "Play-offs",
    teams: "Plan pro Team",
    venues: "Plan pro Halle",
    table: "Tabelle",
    home: "heim",
    away: "auswärts",
    latest: "Letzte Ergebnisse",
    next: "Nächste Spiele",
    pdfHint:
      "Für eine PDF-Datei im Druckfenster bei „Ziel“ den Eintrag „Als PDF speichern“ wählen."
  }
};
