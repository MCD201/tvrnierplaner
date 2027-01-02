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
    noDateFree: "Hat noch keinen Termin.",
    outsideSeason: "Liegt außerhalb der Saison.",
    leagueBlocked: "Liegt in einer spielfreien Zeit der Liga.",
    venueBlocked: "Die Halle ist gesperrt.",
    homeBlocked: "Das Heimteam ist gesperrt.",
    awayBlocked: "Das Auswärtsteam ist gesperrt.",
    sameDay: "Eines der Teams spielt an diesem Tag schon.",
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
      "Das Team steht danach am Ende der Tabelle. Seine offenen Termine werden frei.",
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
  calendar: {
    heading: "Kalenderdatei",
    hint: "Die Spiele zum Einlesen in den Kalender auf Handy oder Computer. Nach einer Verlegung eine neue Datei weitergeben. Spiele ohne Termin fehlen darin.",
    for: "Spiele von",
    all: "Ganze Liga",
    save: "Kalenderdatei speichern"
  },
  prints: {
    withSides: "Mit Heim- und Auswärtstabelle",
    plan: "Spielplan",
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
