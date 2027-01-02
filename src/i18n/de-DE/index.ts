import league from "./league";

export default {
  league,
  app: {
    title: "TVRnierplaner",
    back: "Zur Übersicht",
    undo: "Rückgängig",
    cancel: "Abbrechen",
    close: "Schließen",
    delete: "Löschen",
    notFound: "Diese Seite gibt es nicht.",
    offlineReady:
      "Die App funktioniert auf diesem Gerät jetzt auch ohne Internet.",
    newVersion: "Es gibt eine neue Version der App.",
    update: "Jetzt wechseln",
    later: "Später",
    saveFailed:
      "Die letzte Eingabe konnte nicht im Browser gespeichert werden. Bitte lade jetzt eine Sicherung herunter und prüfe den freien Speicherplatz."
  },
  list: {
    heading: "Turniere und Ligen",
    empty: "Noch kein Turnier und keine Liga angelegt.",
    create: "Neues Turnier",
    name: "Name des Turniers",
    import: "Sicherung laden",
    teams: "Keine Teams | 1 Team | {n} Teams",
    progress: "{played} von {total} Spielen gespielt",
    notDrawn: "noch nicht ausgelost",
    changed: "geändert {date}",
    deleteTitle: "Turnier löschen?",
    deleteText:
      "„{name}“ wird mit allen Ergebnissen aus dem Browser gelöscht. Das lässt sich nicht rückgängig machen. Eine Sicherungsdatei bleibt erhalten.",
    replaceTitle: "Vorhandenen Stand ersetzen?",
    replaceText:
      "„{name}“ gibt es schon, Stand {current}. Die Datei hat den Stand {file}. Soll die Datei den vorhandenen Stand ersetzen?",
    replace: "Ersetzen",
    imported: "„{name}“ geladen",
    problem: {
      notABackup: "Das ist keine Sicherungsdatei des TVRnierplaners.",
      newerVersion:
        "Die Datei stammt aus einer neueren Version der App. Bitte lade die App neu.",
      damaged: "Die Sicherungsdatei ist beschädigt und wurde nicht geladen."
    }
  },
  backup: {
    menu: "Sicherung",
    none: "Keine Sicherungsdatei",
    active: "Gesichert in {file}",
    paused: "Sicherung pausiert",
    failed: "Sicherung fehlgeschlagen",
    choose: "Sicherungsdatei wählen",
    chooseOther: "Andere Datei wählen",
    resume: "Sicherung fortsetzen",
    download: "Sicherung herunterladen",
    fileType: "Sicherung des TVRnierplaners",
    noneText:
      "Die Eingaben liegen nur in diesem Browser. Wähle eine Datei auf dem Laptop oder einem USB-Stick, die nach jeder Eingabe aktualisiert wird.",
    noneTextDownload:
      "Die Eingaben liegen nur in diesem Browser. Lade regelmäßig eine Sicherung herunter. In Chrome geht das automatisch.",
    pausedText:
      "Nach einem Neustart braucht Chrome einmal deine Zustimmung, um weiter in „{file}“ zu schreiben.",
    failedText:
      "In „{file}“ konnte nicht geschrieben werden. Ist der Datenträger noch da? Bei der nächsten Eingabe versucht es die App erneut.",
    error: "Die Datei konnte nicht ausgewählt werden."
  },
  tabs: {
    teams: "Turnier und Teams",
    format: "Form und Auslosung",
    schedule: "Zeitplan",
    matches: "Spiele",
    tables: "Tabellen",
    bracket: "K.-o.-Runde",
    ranking: "Endstand",
    prints: "Aushang"
  },
  tournament: {
    notFound: "Dieses Turnier gibt es in diesem Browser nicht.",
    general: "Turnier",
    name: "Name",
    courts: "Anzahl der Felder",
    needsDraw: "Hier erscheint etwas, sobald ausgelost ist.",
    toDraw: "Zur Auslosung"
  },
  teams: {
    heading: "Teams",
    add: "Team hinzufügen",
    addHint: "Mit Enter bestätigen",
    paste: "Liste einfügen",
    pasteTitle: "Teams als Liste einfügen",
    pasteHint: "Ein Team pro Zeile. Vorhandene Namen werden übersprungen.",
    pasteAction: "1 Team hinzufügen | {n} Teams hinzufügen",
    name: "Teamname",
    seed: "Setzplatz",
    seedHint:
      "Setzplätze sind freiwillig. 1 ist das stärkste Team. Alle ohne Setzplatz werden gelost.",
    remove: "Team {name} entfernen",
    locked:
      "Es ist bereits ausgelost. Namen lassen sich noch ändern, neue Teams und Setzplätze erst wieder nach dem Verwerfen der Auslosung.",
    full: "Mehr als {n} Teams sind nicht möglich.",
    issues: {
      emptyName: "Mindestens ein Team hat keinen Namen.",
      duplicateName: "Zwei Teams haben denselben Namen.",
      duplicateSeed: "Ein Setzplatz ist doppelt vergeben."
    }
  },
  format: {
    heading: "Turnierform",
    locked:
      "Form und Spielweise sind nach der Auslosung fest. Zum Ändern zuerst die Auslosung verwerfen. Nur Takt und Satzdauer lassen sich weiter anpassen.",
    kinds: {
      groupsKnockout: "Gruppen und K.-o.",
      roundRobin: "Jeder gegen jeden",
      knockout: "Reines K.-o.",
      swiss: "Schweizer System"
    },
    groupCount: "Anzahl der Gruppen",
    qualifiers: "Teams pro Gruppe in der Hauptrunde",
    wildcards: "Dazu beste {ranks}",
    rounds: "Anzahl der Runden",
    swissHint:
      "Alle spielen gleich viele Runden. Gelost wird nach jeder Runde, Teams mit ähnlichem Tabellenstand treffen aufeinander. Bei ungerader Teamzahl hat pro Runde ein Team ein Freilos, das als Sieg zählt.",
    legs: "Rückrunde spielen",
    placement: "Platzierungsspiele",
    placements: {
      none: "Keine",
      third: "Nur Platz 3",
      consolation: "Platz 3 und Trostrunde",
      all: "Alle Plätze"
    },
    consolationHint:
      "In der Trostrunde spielen die Verlierer der ersten Runde weiter. Gibt es Freilose, kommen die Verlierer der zweiten Runde dazu.",
    modeHeading: "Spielweise",
    groupMode: "Vorrunde",
    onlyMode: "Alle Spiele",
    knockoutMode: "K.-o.-Runde",
    addStage: "Andere Spielweise für eine Runde",
    removeStage: "Ausnahme für {stage} entfernen",
    modes: {
      timed: "Sätze auf Zeit",
      fixed: "Feste Sätze",
      bestOf: "Gewinnsätze",
      goals: "Tore"
    },
    periods: "Spielabschnitte",
    periodMinutes: "Minuten je Abschnitt",
    periodsTooLong:
      "{sets} x {setMinutes} Minuten passen nicht in den Takt von {minutes} Minuten.",
    draws: "Unentschieden möglich",
    walkoverGoals: "Wertung bei kampflosem Sieg",
    goals: {
      winClear: "Sieg",
      setDraw: "Unentschieden",
      lossClear: "Niederlage",
      winNarrow: "Sieg nach Entscheidung",
      lossNarrow: "Niederlage nach Entscheidung"
    },
    sets: "Sätze",
    setsToWin: "Gewinnsätze",
    setMinutes: "Minuten je Satz",
    setTarget: "Satz bis",
    deciderTarget: "Entscheidungssatz bis",
    minutes: "Takt in Minuten",
    minutesHint: "von Spielbeginn zu Spielbeginn, mit Wechsel",
    setsTooLong:
      "{sets} Sätze zu {setMinutes} Minuten passen nicht in den Takt von {minutes} Minuten.",
    tieKnockout: {
      timed:
        "Bei Gleichstand entscheidet ein zusätzlicher Satz oder ein einzelner Ball.",
      fixed: "Bei Gleichstand folgt ein Entscheidungssatz.",
      goals:
        "Endet ein Spiel unentschieden, fragt die App nach der Entscheidung, etwa dem Siebenmeterschießen. Tore einer Verlängerung trägst du gleich im Ergebnis ein."
    },
    rulesHeading: "Tabellenregeln",
    rulesHint:
      "Vorschlag der App, nicht mit einer Verbandsordnung abgeglichen.",
    pointsPerSet: "Punkte je Satz",
    pointsPerMatch: "Punkte je Spiel",
    setWin: "Satz gewonnen",
    setDraw: "Satz unentschieden",
    winClear: "Sieg ohne Satzverlust",
    winNarrow: "Sieg im Entscheidungssatz",
    lossNarrow: "Niederlage im Entscheidungssatz",
    lossClear: "Niederlage ohne Entscheidungssatz",
    order: "Reihenfolge bei der Platzierung",
    orderEnd: "Danach entscheidet das Los.",
    criteria: {
      points: "Punkte",
      wins: "Gewonnene Spiele",
      setDiff: "Satzdifferenz",
      setRatio: "Satzquotient",
      headToHead: "Direkter Vergleich",
      opponentPoints: "Punkte der Gegner"
    },
    moveUp: "{name} nach oben",
    moveDown: "{name} nach unten",
    removeCriterion: "{name} entfernen",
    addCriterion: "Kriterium ergänzen",
    issues: {
      tooFewTeams: "Es braucht mindestens zwei Teams.",
      tooManyTeams: "Mehr als 64 Teams sind nicht möglich.",
      tooManyGroups:
        "Zu viele Gruppen: Jede Gruppe braucht mindestens zwei Teams.",
      tooManyQualifiers:
        "Aus der kleinsten Gruppe können nicht so viele Teams weiterkommen.",
      tooManyWildcards:
        "So viele beste Teams auf diesem Gruppenplatz gibt es nicht.",
      tooManyRounds:
        "Zu viele Runden: Höchstens halb so viele wie Teams, sonst wiederholen sich Begegnungen."
    }
  },
  summary: {
    heading: "Das kommt dabei heraus",
    matches: "Spiele",
    perTeam: "Spiele pro Team",
    range: "{min} bis {max}",
    end: "Voraussichtliches Ende",
    endPlanned: "Ende laut Zeitplan",
    endHint:
      "Gerechnet mit den Spieltagen und Pausen unter „Zeitplan“, bisher Beginn {start}.",
    tooLong:
      "Das ist {duration} länger als der letzte Spieltag, der um {end} endet.",
    hours: "{hours}:{minutes} Std.",
    courts: "Genutzte Felder",
    courtsLimited:
      "{n} Felder sind mit {teams} Teams nicht gleichzeitig nutzbar, weil jedes Spiel mit dem Schiedsgericht drei Teams bindet."
  },
  sports: {
    label: "Sportart",
    hint: "Ein Wechsel setzt Spielweise und Tabellenregeln auf die Vorlage der Sportart zurück.",
    names: {
      volleyball: "Volleyball",
      beachVolleyball: "Beachvolleyball",
      football: "Fußball",
      handball: "Handball",
      basketball: "Basketball",
      badminton: "Badminton",
      tableTennis: "Tischtennis",
      otherGoals: "Andere Sportart mit Toren",
      otherSets: "Andere Sportart mit Sätzen"
    },
    units: { balls: "Bälle", goals: "Tore", baskets: "Körbe", games: "Einzel" },
    criteria: {
      balls: {
        ballDiff: "Balldifferenz",
        ballRatio: "Ballquotient",
        ballsWon: "Gewonnene Bälle"
      },
      goals: {
        ballDiff: "Tordifferenz",
        ballRatio: "Torquotient",
        ballsWon: "Erzielte Tore"
      },
      baskets: {
        ballDiff: "Korbdifferenz",
        ballRatio: "Korbquotient",
        ballsWon: "Erzielte Körbe"
      },
      games: {
        ballDiff: "Differenz der Einzel",
        ballRatio: "Quotient der Einzel",
        ballsWon: "Gewonnene Einzel"
      }
    }
  },
  swiss: {
    round: "Runde {n} von {total}",
    open: "Noch 1 Spiel, danach kann die nächste Runde ausgelost werden. | Noch {n} Spiele, danach kann die nächste Runde ausgelost werden.",
    lastOpen: "Letzte Runde, noch 1 Spiel. | Letzte Runde, noch {n} Spiele.",
    ready:
      "Alle Ergebnisse sind da. Beim Auslosen von Runde {n} spielen Teams mit ähnlichem Tabellenstand gegeneinander, keine Begegnung wiederholt sich. Drucke den Aushang danach neu.",
    missing: "In einer früheren Runde fehlt noch ein Ergebnis.",
    done: "Alle Runden sind gespielt.",
    draw: "Runde {n} auslosen",
    redraw: "Runde {n} neu auslosen",
    bye: "Freilos: {teams}",
    later:
      "Hier steht Runde 1. Die weiteren Runden lost du unter „Spiele“ aus, sobald die vorige gespielt ist.",
    moreRounds:
      "Die nächsten Spiele stehen fest, sobald die laufende Runde beendet ist."
  },
  live: {
    idle: "Hier erscheint am Spieltag der Verzug.",
    onTime: "Im Zeitplan.",
    delay: "Etwa {n} Minuten Verzug ({courts})",
    forecast: "Ende laut Plan {planned}, voraussichtlich {expected}",
    adjust: "Zeitplan anpassen",
    measures: {
      shift: "Verschieben",
      shiftHint:
        "Offene Spiele rücken nach hinten, Felder und Reihenfolge bleiben. Lücken und Pausen fangen Verzug auf.",
      shorten: "Kürzen",
      shortenHint:
        "Offene Spiele werden kürzer und rücken auf. Laufende Spiele und Runden mit eigener Spielweise bleiben unverändert.",
      spread: "Neu verteilen",
      spreadHint:
        "Alle offenen Spiele werden neu geplant, zum Beispiel wenn ein Feld ausfällt. Gespielte und laufende Spiele bleiben. Ein abgewähltes Feld wird bis zum Turnierende nicht mehr genutzt."
    },
    delayLabel: "Verzug in Minuten",
    scope: "Betroffenes Feld",
    allCourts: "Alle Felder",
    openCount: "(1 offenes Spiel) | ({n} offene Spiele)",
    nothingToShorten: "Es gibt keine Spiele mehr, die sich kürzen lassen.",
    unfair:
      "In der Vorrunde sind schon Spiele in voller Länge gespielt. Ergebnisse innerhalb einer Gruppe sind dann nicht mehr vergleichbar, bei weniger Sätzen gibt es auch weniger Punkte.",
    from: "Neue Spiele frühestens ab",
    propose: "Vorschlag erstellen",
    failures: {
      needsLot:
        "In einer Gruppe steht noch ein Losentscheid aus. Bitte zuerst unter „Tabellen“ eintragen.",
      impossible: "Mit diesen Angaben lässt sich kein Zeitplan erstellen."
    },
    oldEnd: "Bisheriges Ende",
    newEnd: "Neues Ende",
    changed: "Geänderte Spiele",
    overtime: "Das Turnier endet dann {duration} nach dem spätesten Ende.",
    dropped: "entfällt",
    apply: "Übernehmen"
  },
  withdraw: {
    action: "Team fällt aus",
    title: "{team} fällt aus",
    beforeStart:
      "Es ist noch nichts gespielt. Rückt ein anderes Team nach, ändere einfach den Namen. Soll das Team ganz verschwinden, verwirf die Auslosung und lose neu aus.",
    kinds: {
      void: "Alle Gruppenspiele des Teams zählen nicht, auch die schon gespielten.",
      lost: "Gespielte Ergebnisse bleiben, offene Spiele gelten als zu null verloren.",
      knockout:
        "Alle bisherigen Ergebnisse bleiben. In jedem offenen Spiel des Teams kommt der Gegner kampflos weiter."
    },
    last: "Das Team rückt ans Ende seiner Gruppentabelle. In der K.-o.-Runde kommt sein Gegner kampflos weiter.",
    referees:
      "Offene Einsätze als Schiedsgericht übernehmen freie Teams. Alle anderen Spiele behalten ihre Zeiten.",
    confirm: "Ausfall eintragen",
    out: "ausgefallen",
    swiss:
      "Gespielte Ergebnisse bleiben. Ein schon ausgelostes Spiel gilt als zu null verloren, danach wird das Team nicht mehr gelost und steht am Tabellenende.",
    reinstate: "Ausfall zurücknehmen"
  },
  beamer: {
    open: "Beamer",
    now: "Jetzt",
    next: "Als Nächstes",
    latest: "Zuletzt gespielt",
    pause: "Anhalten",
    resume: "Weiter wechseln",
    nextPage: "Nächste Seite",
    fullscreen: "Vollbild",
    waiting: "Das Turnier beginnt bald.",
    free: "frei",
    done: "Alle Spiele sind gespielt."
  },
  draw: {
    start: "Auslosen",
    again: "Neu auslosen",
    discard: "Auslosung verwerfen",
    toPlan: "Weiter zum Zeitplan",
    planLostTitle: "Zeitplan geht verloren",
    planLostText:
      "Der Zeitplan wurde von Hand geändert. Beim neuen Auslosen wird er entfernt.",
    heading: "Auslosung",
    swapHint: "Zum Tauschen zwei Teams nacheinander anklicken.",
    swapLocked: "Es gibt schon Ergebnisse, die Auslosung ist damit fest.",
    discardTitle: "Auslosung verwerfen?",
    discardText:
      "Alle Spiele werden entfernt. Ein Ergebnis ist eingetragen, das dabei verloren geht. | Alle Spiele werden entfernt. Es sind {n} Ergebnisse eingetragen, die dabei verloren gehen.",
    bye: "Freilos"
  },
  match: {
    number: "Spiel {n}",
    group: "Gruppe {group}",
    round: "Runde {n}",
    groupPhase: "Vorrunde, Runde {n}",
    onlyRound: "Runde {n}",
    knockoutPhase: "K.-o.-Phase, Runde {n}",
    versus: "gegen",
    walkover: "kampflos",
    void: "entfällt",
    ignored: "zählt nicht",
    stages: {
      final: "Finale",
      third: "Spiel um Platz 3",
      sf: "Halbfinale",
      qf: "Viertelfinale",
      r16: "Achtelfinale",
      r32: "Sechzehntelfinale",
      r64: "Runde der letzten 64"
    },
    place: "Spiel um Platz {n}",
    places: "Plätze {from} bis {to}",
    consolation: "Trostrunde, Plätze {from} bis {to}",
    groupRank: {
      r2: "Gruppenzweiter",
      r3: "Gruppendritter",
      r4: "Gruppenvierter",
      other: "Gruppenplatz {n}"
    },
    groupRanks: {
      r2: "Gruppenzweite",
      r3: "Gruppendritte",
      r4: "Gruppenvierte",
      other: "Teams auf Gruppenplatz {n}"
    },
    slot: {
      rank: "{rank}. Gruppe {group}",
      winner: "Sieger Spiel {n}",
      loser: "Verlierer Spiel {n}",
      best: "Bester {rank}",
      rest: "Übriger {rank}",
      seat: "wird ausgelost",
      lot: "Los {n} in Runde {round}"
    }
  },
  plan: {
    settings: "Spieltage und Pausen",
    settingsHint:
      "Änderungen wirken sich aus, sobald der Zeitplan neu erstellt wird.",
    day: "Spieltag {n}",
    unknownDay: "Tag {n}, nicht angelegt",
    date: "Datum",
    from: "Beginn",
    to: "Spätestes Ende",
    pause: "Pause {from} bis {to}",
    pauseFrom: "Pause von",
    pauseTo: "Pause bis",
    addPause: "Pause einfügen",
    removePause: "Pause entfernen",
    addDay: "Spieltag hinzufügen",
    removeDay: "Spieltag {n} entfernen",
    removeDayTitle: "Spieltag entfernen?",
    removeDayText:
      "Der vorhandene Zeitplan wird dabei entfernt und muss neu erstellt werden.",
    dateOrder: "Die Spieltage sind nicht in zeitlicher Reihenfolge.",
    minRest: "Mindestpause zwischen zwei Spielen eines Teams, in Minuten",
    finalAlone: "Finale allein spielen, wenn alle anderen Spiele beendet sind",
    knockoutDay: "K.-o.-Runde beginnt frühestens an",
    create: "Zeitplan erstellen",
    recreate: "Neu erstellen",
    recreateTitle: "Zeitplan neu erstellen?",
    recreateEdited: "Deine Änderungen von Hand gehen dabei verloren.",
    recreateResults:
      "Es gibt schon Ergebnisse. Alle Spiele bekommen neue Zeiten und Nummern, auch die bereits gespielten.",
    print: "Aushang drucken",
    none: "Noch kein Zeitplan. Prüfe die Spieltage und erstelle ihn dann.",
    end: "Ende",
    dayTime: "{day}, {time}",
    duties: "Einsätze als Schiedsgericht pro Team",
    backToBack: "Spiele ohne Pause davor",
    highlight: "Team hervorheben",
    editHint:
      "Zum Tauschen oder Verschieben ein Spiel auf ein anderes oder auf eine freie Stelle ziehen. Anklicken öffnet Uhrzeit, Feld und Schiedsgericht.",
    outdated:
      "Der Takt wurde seit dem Erstellen geändert. Der Zeitplan rechnet noch mit den alten Zeiten.",
    overtime:
      "Die Zeit reicht nicht: Das letzte Spiel endet {duration} nach dem spätesten Ende. Es hilft, früher zu beginnen, den Takt zu verkürzen, mehr Felder zu nutzen oder Platzierungsspiele wegzulassen.",
    problemCount:
      "Ein Punkt im Zeitplan passt nicht: | {n} Punkte im Zeitplan passen nicht:",
    more: "und {n} weitere",
    newProblems: "Dadurch passt etwas nicht mehr: {text}",
    problems: {
      court: "Spiel {n}: Auf dem Feld läuft noch Spiel {other}.",
      team: "Spiel {n}: Ein Team ist gleichzeitig bei Spiel {other} eingeteilt.",
      selfReferee: "Spiel {n}: Das Schiedsgericht spielt selbst mit.",
      tooEarly:
        "Spiel {n}: Beginnt, bevor durch Spiel {other} feststeht, wer dran ist.",
      shortRest: "Spiel {n}: Zu wenig Pause nach Spiel {other}.",
      outsideDay: "Spiel {n}: Liegt außerhalb des Spieltags.",
      inBreak: "Spiel {n}: Liegt in einer Pause.",
      unknownCourt: "Spiel {n}: Das Feld gibt es nicht.",
      noReferee: "Spiel {n}: Hat kein Schiedsgericht.",
      withdrawnReferee: "Spiel {n}: Das Schiedsgericht ist ausgefallen.",
      missing: "Spiel {n}: Hat keinen Termin."
    },
    time: "Zeit",
    court: "Feld {n}",
    courtLabel: "Feld",
    referee: "Pfeift: {team}",
    refereeLabel: "Schiedsgericht",
    noReferee: "Kein Schiedsgericht",
    refereeOption:
      "{team} (sonst nicht eingeteilt) | {team} (sonst 1 Einsatz) | {team} (sonst {n} Einsätze)",
    dayLabel: "Tag"
  },
  prints: {
    documents: {
      plan: "Gesamtplan",
      courts: "Plan pro Feld",
      teams: "Plan pro Team",
      tables: "Tabellen",
      bracket: "K.-o.-Runde",
      reports: "Spielberichte",
      rules: "Regelblatt"
    },
    print: "Drucken",
    paper: "Papier",
    needsPlan: "Dafür braucht es zuerst einen Zeitplan.",
    toPlan: "Zum Zeitplan",
    problems:
      "Im Zeitplan passt noch etwas nicht. Bitte vor dem Aushängen prüfen.",
    revision: "Stand {n}, {date}",
    printed: "Gedruckt {date}",
    page: "Seite",
    match: "Spiel",
    pairing: "Begegnung",
    result: "Ergebnis",
    allTeams: "Alle Teams",
    team: "Team",
    plays: "spielt",
    referees: "pfeift",
    against: "gegen {team}",
    between: "{a} gegen {b}",
    after: "Danach, je nach Ergebnis",
    asRank: "als {rank}.",
    asWinner: "bei Sieg",
    asLoser: "bei Niederlage",
    reportPhase: "Spiele",
    reportPhases: {
      all: "Alle offenen",
      group: "Offene der Vorrunde",
      knockout: "Offene der K.-o.-Runde"
    },
    noReports: "Alle Spiele sind gespielt.",
    set: "Satz {n}",
    period: "Abschnitt {n}",
    finalScore: "Endstand",
    decider: "Entscheidung",
    reportHint: "Bitte gleich nach dem Spiel zur Turnierleitung bringen."
  },
  rules: {
    format: "Ablauf",
    teams: "{teams} Teams spielen auf {courts} Feldern.",
    oneCourt: "{teams} Teams spielen auf einem Feld.",
    groups:
      "Vorrunde in {n} Gruppen, jeder gegen jeden. | Vorrunde in {n} Gruppen, jeder gegen jeden.",
    groupsTwice: "Vorrunde in {n} Gruppen, jeder gegen jeden mit Rückrunde.",
    qualifiers:
      "Der Gruppenerste kommt in die Hauptrunde. | Die ersten {n} jeder Gruppe kommen in die Hauptrunde.",
    wildcards: "Beste {ranks}, die ebenfalls weiterkommen: {n}.",
    swiss:
      "Alle spielen {n} Runden. Nach jeder Runde wird neu gelost, Teams mit ähnlichem Tabellenstand treffen aufeinander. Keine Begegnung wiederholt sich.",
    swissBye: "Pro Runde hat ein Team ein Freilos, das als Sieg zählt.",
    roundRobin: "Jeder spielt gegen jeden.",
    roundRobinTwice: "Jeder spielt zweimal gegen jeden.",
    knockout: "Wer verliert, scheidet aus dem Rennen um den Turniersieg aus.",
    placements: {
      none: "Es gibt keine Platzierungsspiele.",
      third: "Zusätzlich gibt es ein Spiel um Platz 3.",
      consolation:
        "Es gibt ein Spiel um Platz 3. Die Verlierer der ersten Runde spielen in der Trostrunde weiter.",
      all: "Alle Plätze werden ausgespielt."
    },
    times: "Zeiten",
    day: "{day}: Beginn {from}.",
    pauses: "Pause {list}.",
    pauseRange: "{from} bis {to}",
    modeHeading: "Spielweise",
    everyMatch: "Alle Spiele",
    goals: "{minutes} Minuten Spielzeit | {n} x {minutes} Minuten",
    tieGoals:
      "bei Gleichstand Verlängerung oder Entscheidungsschießen nach Ansage",
    timed: "1 Satz zu {minutes} Minuten | {n} Sätze zu je {minutes} Minuten",
    fixed: "1 Satz bis {target} | {n} Sätze bis {target}",
    fixedDecider: "bei Gleichstand Entscheidungssatz bis {target}",
    bestOf: "1 Gewinnsatz bis {target} | {n} Gewinnsätze bis {target}",
    bestOfDecider: "Entscheidungssatz bis {target}",
    pace: "Takt {minutes} Minuten",
    tieTimed: "bei Gleichstand ein zusätzlicher Satz oder ein einzelner Ball",
    table: "Tabelle",
    pointsPerSet: "Punkte je Satz: gewonnen {win}, unentschieden {draw}.",
    pointsPerMatch:
      "Punkte je Spiel: Sieg {winClear}, Niederlage {lossClear}. Mit Entscheidungssatz: Sieg {winNarrow}, Niederlage {lossNarrow}.",
    pointsGoals:
      "Punkte je Spiel: Sieg {winClear}, Unentschieden {setDraw}, Niederlage {lossClear}.",
    pointsNoDraw:
      "Punkte je Spiel: Sieg {winClear}, Niederlage {lossClear}. Nach einer Entscheidung: Sieg {winNarrow}, Niederlage {lossNarrow}.",
    opponentPoints:
      "Punkte der Gegner: alle Tabellenpunkte der Teams, gegen die man gespielt hat.",
    order:
      "Bei der Platzierung zählt der Reihe nach: {list}. Danach entscheidet das Los.",
    referees: "Schiedsgericht",
    refereesText:
      "Die Teams pfeifen selbst. Wer wann pfeift, steht im Zeitplan bei jedem Spiel.",
    refereesCount:
      "Jedes Team ist einmal eingeteilt. | Jedes Team ist {n}-mal eingeteilt.",
    refereesRange:
      "Je nach Verlauf ist jedes Team {min}- bis {max}-mal eingeteilt.",
    refereesReport:
      "Das Schiedsgericht füllt den Spielbericht aus und bringt ihn gleich zur Turnierleitung."
  },
  matches: {
    open: "Offen",
    played: "Gespielt",
    all: "Alle",
    search: "Team oder Spielnummer",
    progress: "{played} von {total} gespielt",
    noneOpen: "Alle Spiele sind gespielt.",
    noneFound: "Kein Spiel gefunden.",
    enter: "Ergebnis eintragen",
    edit: "Ergebnis ändern",
    conflict: "Teams passen nicht mehr",
    conflictBanner:
      "Bei einem Spiel passen die Teams nach einer Korrektur nicht mehr zum aktuellen Stand: {list} | Bei {n} Spielen passen die Teams nach einer Korrektur nicht mehr zum aktuellen Stand: {list}"
  },
  result: {
    set: "Satz {n}",
    decider: "Entscheidung",
    save: "Speichern",
    remove: "Ergebnis löschen",
    scoreOf: "{set}, {team}",
    conflict:
      "Nach heutigem Stand müssten hier {a} und {b} spielen. Das gespielte Ergebnis bleibt bestehen, bis du es löschst.",
    unknown: "noch offen",
    correctionTitle: "Bereits gespielte Spiele betroffen",
    correctionText:
      "Durch diese Änderung müssten in folgenden Spielen andere Teams antreten: {list}. Die gespielten Ergebnisse bleiben erhalten und werden markiert.",
    correctionOk: "Trotzdem speichern",
    errors: {
      incomplete: "Bitte alle Sätze eintragen.",
      incompleteGoals: "Bitte das Ergebnis eintragen.",
      invalidNumber: "Bitte nur ganze Zahlen eintragen.",
      tooManySets: "Das sind zu viele Sätze.",
      setTied: "Ein Satz kann hier nicht unentschieden enden.",
      needsDecider: "Unentschieden. Bitte die Entscheidung eintragen.",
      deciderTied: "Die Entscheidung kann nicht unentschieden enden.",
      noWinnerYet: "Es steht noch kein Sieger fest.",
      playedOn: "Das Spiel war vorher schon entschieden."
    },
    hints: {
      unusualScore: "Ungewöhnlicher Spielstand. Bitte noch einmal prüfen."
    }
  },
  tables: {
    team: "Team",
    rank: "Platz",
    played: "Spiele",
    record: "S-U-N",
    recordTitle: "Siege, Unentschieden, Niederlagen",
    sets: "Sätze",
    opponents: "Gegner",
    opponentsTitle: "Punkte aller bisherigen Gegner",
    comparison: "Vergleich der {rank}. Plätze",
    average:
      "Die Gruppen sind verschieden groß, deshalb zählt der Durchschnitt je Spiel.",
    points: "Punkte",
    progress: "{played} von {total} Spielen",
    complete: "abgeschlossen",
    qualifies: "kommt in die Hauptrunde",
    tie: "Gleichstand nach allen Kriterien: {teams}. Bitte lost die Reihenfolge aus.",
    enterLot: "Los eintragen",
    lotted: "Per Los entschieden: {teams}",
    redoLot: "Los ändern",
    lotTitle: "Reihenfolge nach Los",
    lotHint: "Oben steht der bessere Platz.",
    lotRandom: "App losen lassen",
    lotSave: "Übernehmen"
  },
  bracket: {
    main: "Hauptrunde",
    placement: "Platzierungsspiele",
    consolation: "Platz 3 und Trostrunde",
    none: "Diese Turnierform hat keine K.-o.-Runde."
  },
  ranking: {
    preliminary: "Vorläufig: Plätze werden eingetragen, sobald sie feststehen.",
    place: "{n}.",
    shared: "{from}. bis {to}.",
    pending: "noch offen",
    winner: "Turniersieger"
  }
};
