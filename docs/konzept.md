# Konzept TVRnierplaner

Stand: Entwurf 1. Dieses Dokument ist die Arbeitsgrundlage und wird mit jeder Entscheidung angepasst.

- **Entschieden** heißt: so abgesprochen.
- **Vorschlag** heißt: noch nicht abgesprochen, kann sich ändern.

## 1. Worum es geht

Die Turnierleitung plant mit der App ein Turnier und führt es am Turniertag durch: Teilnehmer erfassen, Spielplan erzeugen, Ergebnisse eintragen, bei Verzug umplanen, Tabellen zeigen.

**Entschieden**

| Thema          | Entscheidung                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------- |
| Sportarten     | Mehrere. Zählweise und Tabellenregeln werden pro Turnier eingestellt.                               |
| Nutzung        | Ein Gerät bei der Turnierleitung, ohne Server und ohne Internet in der Halle.                       |
| Turnierformen  | Jeder gegen jeden, Gruppen + K.-o., reines K.-o., Schweizer System                                  |
| Version 1 kann | Zeit- und Feldplan, Umplanen bei Verzug und Ausfällen, Schiedsrichtereinteilung, Aushang und Beamer |

**Nicht in Version 1:** Online-Anmeldung, Startgeld, Live-Ansicht auf den Handys der Zuschauer, Eingabe von mehreren Geräten.

## 2. Ablauf aus Sicht der Turnierleitung

1. **Anlegen:** Name, Datum, Sportart, Felder, Beginn und spätestes Ende.
2. **Teilnehmer:** eintippen oder als Liste einfügen, bei Bedarf Setzplätze vergeben.
3. **Turnierform:** Form wählen. Die App zeigt sofort Anzahl der Spiele und voraussichtliches Ende, noch bevor ausgelost wird.
4. **Auslosen und planen:** Gruppen losen, Spielplan erzeugen, einzelne Spiele von Hand verschieben.
5. **Turniertag:** Spiele starten, Ergebnisse eintragen, umplanen. Tabellen und K.-o.-Runde füllen sich selbst.
6. **Abschluss:** Endplatzierung drucken, Turnier als Datei ablegen.

Schritt 3 ist wichtig, weil dort die meisten Planungsfehler entstehen: zu viele Spiele für zu wenig Hallenzeit.

## 3. Begriffe

```text
Turnier
├── Felder, Spielzeiten, Schiedsrichter
└── Wettbewerb            z. B. "Damen", "Mixed"
    ├── Teilnehmer        Team, Doppel oder Einzelperson
    └── Phase             Gruppenphase, K.-o.-Runde, Schweizer Runden
        └── Spiel         zwei Plätze, Feld, Uhrzeit, Schiedsrichter, Ergebnis
```

**Vorschlag: Ein Spiel hat zwei Plätze, nicht zwei Teams.** Ein Platz ist entweder ein Teilnehmer oder ein Verweis wie "1. Gruppe A" oder "Verlierer Spiel 12". So stehen Uhrzeit, Feld und Schiedsrichter des Finales schon morgens auf dem Aushang, bevor die Finalisten feststehen.

**Vorschlag: Mehrere Wettbewerbe von Anfang an im Datenmodell.** Damen und Mixed teilen sich oft Felder und Spieler. Das nachträglich einzubauen wäre teuer. Die Oberfläche beginnt mit einem Wettbewerb.

**Tabellen werden nie gespeichert,** sondern immer aus den Ergebnissen berechnet. Eine Korrektur wirkt damit überall sofort.

## 4. Sportarten

Eine Sportart ist ein Satz Einstellungen, kein eigener Programmteil:

| Einstellung            | Beispiele                                                               |
| ---------------------- | ----------------------------------------------------------------------- |
| Ergebnis               | Tore oder Sätze mit Punkten                                             |
| Spielende              | nach Zeit, nach Gewinnsätzen, feste Satzzahl                            |
| Unentschieden          | erlaubt oder nicht, in der K.-o.-Runde nie                              |
| Tabellenpunkte         | 3/1/0, 2/1/0, oder nach Satzergebnis 3/2/1/0                            |
| Reihenfolge in Tabelle | sortierbare Liste: Punkte, Differenz, Quotient, direkter Vergleich, Los |
| Dauer                  | Spielzeit plus Wechselpause, bei Satzspielen eine Schätzung             |

Mitgeliefert werden Vorlagen je Sportart. Alles daran lässt sich pro Turnier ändern, weil Ausschreibungen vom Verband abweichen.

Sind Teams nach allen Kriterien gleich, entscheidet die App nicht still, sondern fragt nach dem Losergebnis.

## 5. Turnierformen

| Form              | Regeln                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| Jeder gegen jeden | Eine Gruppe, wahlweise mit Rückrunde.                                                                        |
| Gruppen + K.-o.   | Gruppen nach Setzplatz oder Los, dann Überkreuzspiele. Wahlweise beste Gruppendritte und Platzierungsspiele. |
| Reines K.-o.      | Setzliste, Freilose für die Topgesetzten, Spiel um Platz 3, wahlweise Trostrunde.                            |
| Schweizer System  | Feste Rundenzahl, Paarung nach Tabellenstand ohne Wiederholung. Bei ungerader Zahl ein Freilos pro Runde.    |

**Besonderheit beim Schweizer System:** Paarungen stehen erst fest, wenn die vorige Runde beendet ist. Der Zeitplan kann vorab nur Rundenblöcke reservieren. Der Aushang wird deshalb nach jeder Runde neu gedruckt.

## 6. Zeit- und Feldplan

**Muss immer gelten**

- Ein Feld hat höchstens ein Spiel zur selben Zeit.
- Ein Team spielt oder pfeift, nie beides gleichzeitig.
- Ein Spiel beginnt erst, wenn die Spiele beendet sind, aus denen sich seine Teilnehmer ergeben.
- Die eingestellte Mindestpause wird eingehalten.

**Soll möglichst gelten**

- wenige Spiele direkt hintereinander, aber auch keine langen Leerzeiten
- gleich viele Schiedsrichtereinsätze für alle
- das Finale läuft allein, wenn genug Zeit ist

Verletzt eine Änderung von Hand eine Muss-Regel, zeigt die App das am Spiel an.

**Schiedsrichter gehören in den Plan, nicht dahinter.** Pfeifen die Teams selbst, bindet jedes Spiel drei Teams. Probe mit 12 Teams in 2 Sechsergruppen, dazu Halbfinale, Spiel um Platz 3 und Finale, also 34 Spiele im 20-Minuten-Takt:

| Felder | Dauer         | Spiele am Stück | Einsätze als Schiedsrichter in den Gruppen |
| ------ | ------------- | --------------- | ------------------------------------------ |
| 3      | 4:00 Std.     | höchstens 2     | 2 bis 3 pro Team                           |
| 4      | 3:20 Std.     | höchstens 3     | 2 bis 3 pro Team                           |
| 5      | nicht möglich |                 | es bräuchte 15 Teams gleichzeitig          |

Spiel um Platz 3 und Finale laufen in dieser Rechnung gleichzeitig.

**Vorschlag zum Verfahren:** Die App erzeugt in kurzer Zeit viele Pläne und behält den besten. Für die Gruppenspiele im Beispiel brauchten 3000 Versuche rund 0,2 Sekunden. Ein spezielles Optimierungsprogramm ist dafür nicht nötig.

Als Schiedsrichter sind Teams oder benannte Personen möglich. Eine Person kann einem Team zugeordnet sein und pfeift dann nicht, während es spielt.

## 7. Turniertag

### Verzug

Die App vergleicht geplante und tatsächliche Zeiten und zeigt das neue voraussichtliche Ende. Drei Maßnahmen stehen zur Wahl:

- **Verschieben:** offene Spiele rücken nach hinten, Felder und Reihenfolge bleiben.
- **Kürzen:** kürzere Spielzeit oder weniger Sätze für die noch offenen Spiele. Innerhalb einer Gruppe warnt die App, weil die Ergebnisse dann nicht mehr vergleichbar sind.
- **Neu verteilen:** offene Spiele werden neu geplant, etwa wenn ein Feld ausfällt.

**Der Plan ändert sich nie von selbst.** Die App zeigt vorher, welche Spiele sich ändern, und erst die Turnierleitung übernimmt es. Jeder Aushang trägt Nummer und Uhrzeit ("Stand 3, 13:40"), damit alte Ausdrucke erkennbar sind.

### Ausfall eines Teams

| Zeitpunkt          | Vorschlag                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| Vor Beginn         | Team entfernen oder ersetzen, Plan neu erzeugen.                                                          |
| In der Gruppe      | Alle Spiele des Teams zählen nicht, oder nur die offenen werden als verloren gewertet. Die Leitung wählt. |
| In der K.-o.-Runde | Der Gegner kommt weiter.                                                                                  |
| Schweizer System   | Gespielte Ergebnisse bleiben, das Team wird nicht mehr gelost.                                            |

Offene Schiedsrichtereinsätze des Teams werden neu vergeben.

### Korrekturen

Jede Eingabe lässt sich rückgängig machen. Ändert eine Korrektur die Gruppenplatzierung, obwohl die K.-o.-Runde schon läuft, warnt die App und ändert keine begonnenen Spiele.

### Anzeige

- **Aushang (A4/A3):** Gesamtplan, Plan pro Feld, Plan pro Team, Tabellen, Turnierbaum, leere Spielberichte.
- **Beamer:** eigenes Fenster mit laufenden Spielen, nächsten Spielen und Tabellen im Wechsel. Aktualisiert sich bei jeder Eingabe.

## 8. Technik

Das vorhandene Gerüst (Quasar, Vue, TypeScript, Pinia) passt und bleibt.

| Thema        | Vorschlag                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| Auslieferung | Installierbare Web-App (PWA): einmal mit Internet öffnen, danach offline nutzbar. Bereitstellung über GitHub Pages. |
| Speicherung  | Im Browser (IndexedDB) nach jeder Eingabe. Zusätzlich Sicherungsdatei zum Speichern und Laden.                      |
| Beamer       | Zweites Browserfenster auf demselben Gerät, Abgleich ohne Server.                                                   |
| Aufbau       | Turnierlogik in `src/domain/` als reines TypeScript ohne Oberfläche, dadurch einzeln testbar.                       |
| Tests        | Vitest für Auslosung, Tabellen und Zeitplan. Das sind die Stellen, an denen Fehler ein Turnier kosten.              |
| Sprache      | Deutsch als Standard, Texte über das vorhandene vue-i18n.                                                           |

In einer Probe mit dem vorhandenen Gerüst (Chromium) startete die PWA ohne Server neu, und ein zweites Fenster empfing offline Daten vom ersten.

**Risiko Datenverlust:** Browser dürfen gespeicherte Daten löschen, und der Testbrowser hat dauerhaften Speicher nicht zugesagt. Die App erinnert deshalb nach der Auslosung und während des Turniers an die Sicherungsdatei. Reicht das nicht, ist eine Desktop-App (Electron) mit demselben Code die Alternative.

**Datenschutz:** Das Repository ist öffentlich. Teilnehmerdaten bleiben auf dem Gerät und kommen nicht ins Repository, auch nicht als Testdaten.

## 9. Etappen

Version 1 ist umfangreich. Vorschlag: vier Etappen, jede für sich benutzbar.

1. **Turnierkern:** Turnier und Teilnehmer anlegen, Sportvorlagen, jeder gegen jeden, Gruppen + K.-o., reines K.-o., Ergebnisse, Tabellen, Speichern und Sicherungsdatei.
2. **Planung:** Zeit- und Feldplan mit Schiedsrichtern, Bearbeiten von Hand, Aushang. _Ab hier für ein echtes Turnier brauchbar._
3. **Turniertag:** Verzug, Ausfälle, Beamer.
4. **Ausbau:** Schweizer System, mehrere Wettbewerbe in der Oberfläche, Trostrunde.

Das Schweizer System steht hinten, weil es als einzige Form eine eigene Planungslogik braucht.

## 10. Offene Fragen

1. **Erstes Turnier:** Welche Sportart, wie viele Teams und Felder, wann? Das bestimmt die erste Vorlage und liefert echte Testdaten für den Zeitplan.
2. **Mehrere Wettbewerbe:** Laufen Damen, Herren, Mixed oder Altersklassen gleichzeitig auf denselben Feldern? Falls ja, rückt das in Etappe 2 vor.
3. **Schiedsrichter:** Pfeifen bei euch Teams, benannte Personen oder beides?
4. **Gerät:** Welcher Rechner und welcher Browser stehen am Turniertag bereit?
5. **Dauer:** Gibt es Turniere über mehrere Tage?
