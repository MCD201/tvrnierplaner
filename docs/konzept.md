# Konzept TVRnierplaner

Stand: Entwurf 7, alle vier Etappen sind umgesetzt. Dieses Dokument ist die Arbeitsgrundlage und wird mit jeder Entscheidung angepasst.

Der Ligabetrieb hat ein [eigenes Konzept](liga.md).

- **Entschieden** heißt: so abgesprochen.
- **Vorschlag** heißt: noch nicht abgesprochen, kann sich ändern.

## 1. Worum es geht

Die Turnierleitung plant mit der App ein Turnier und führt es am Turniertag durch: Teilnehmer erfassen, Spielplan erzeugen, Ergebnisse eintragen, bei Verzug umplanen, Tabellen zeigen.

**Entschieden**

| Thema          | Entscheidung                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------- |
| Erstes Turnier | Volleyball, 16 Teams, 3 Felder. Termin noch offen.                                                  |
| Sportarten     | Mehrere. Zählweise und Tabellenregeln werden pro Turnier eingestellt. Volleyball kommt zuerst.      |
| Nutzung        | Ein Laptop mit Chrome bei der Turnierleitung, ohne Server und ohne Internet in der Halle.           |
| Turnierformen  | Jeder gegen jeden, Gruppen + K.-o., reines K.-o., Schweizer System                                  |
| Wettbewerbe    | Ein Turnier hat genau einen Wettbewerb.                                                             |
| Schiedsrichter | Die Teams pfeifen selbst.                                                                           |
| Dauer          | Meist ein Tag, mehrere Spieltage müssen möglich sein.                                               |
| Spielweise     | Auf Zeit, feste Sätze und Gewinnsätze sind alle möglich.                                            |
| Regeln         | Es gibt keine vorhandene Ausschreibung. Es gelten die Vorlagen der App, jeder Wert ist änderbar.    |
| Version 1 kann | Zeit- und Feldplan, Umplanen bei Verzug und Ausfällen, Schiedsrichtereinteilung, Aushang und Beamer |

**Nicht in Version 1:** Online-Anmeldung, Startgeld, Live-Ansicht auf den Handys der Zuschauer, Eingabe von mehreren Geräten, mehrere Wettbewerbe auf denselben Feldern, namentlich eingeteilte Schiedsrichter.

## 2. Ablauf aus Sicht der Turnierleitung

1. **Anlegen:** Name, Sportart, Felder und je Spieltag Datum, Beginn und spätestes Ende.
2. **Teilnehmer:** eintippen oder als Liste einfügen, bei Bedarf Setzplätze vergeben.
3. **Turnierform:** Form wählen. Die App zeigt sofort Anzahl der Spiele und voraussichtliches Ende, noch bevor ausgelost wird.
4. **Auslosen und planen:** Gruppen losen, Spielplan erzeugen, einzelne Spiele von Hand verschieben.
5. **Turniertag:** Spiele starten, Ergebnisse eintragen, umplanen. Tabellen und K.-o.-Runde füllen sich selbst.
6. **Abschluss:** Endplatzierung drucken, Turnier als Datei ablegen.

Schritt 3 ist wichtig, weil dort die meisten Planungsfehler entstehen: zu viele Spiele für zu wenig Hallenzeit.

## 3. Begriffe

```text
Turnier
├── Spieltage             Datum, Beginn, Ende
├── Felder
├── Teilnehmer            Team, Doppel oder Einzelperson
└── Phasen                Gruppenphase, K.-o.-Runde, Schweizer Runden
    └── Spiele            zwei Plätze, Schiedsrichter, Feld, Uhrzeit, Ergebnis
```

**Vorschlag: Ein Spiel hat Plätze, nicht Teams.** Ein Platz ist entweder ein Teilnehmer oder ein Verweis wie "1. Gruppe A" oder "Verlierer Spiel 12". So stehen Uhrzeit und Feld des Finales schon morgens auf dem Aushang, bevor die Finalisten feststehen.

**Auch das Schiedsgericht ist ein Platz.** "3. Gruppe C pfeift Viertelfinale 1" lässt sich damit genauso vorab planen.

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

### Vorlage Volleyball

| Spielweise              | Tabellenpunkte                           | Takt (Schätzung) |
| ----------------------- | ---------------------------------------- | ---------------- |
| Zwei Sätze auf Zeit     | je gewonnenem Satz 1, Gleichstand je 0,5 | 30 Minuten       |
| Zwei feste Sätze bis 25 | je gewonnenem Satz 1                     | 45 Minuten       |
| Zwei Gewinnsätze        | 2:0 gibt 3/0, 2:1 gibt 2/1               | 60 Minuten       |

- **Takt** ist die Zeit von Spielbeginn zu Spielbeginn auf einem Feld, also mit Wechsel und Einspielen.
- **Reihenfolge in der Tabelle:** Punkte, gewonnene Spiele, Satzdifferenz, Balldifferenz, direkter Vergleich, Los.
- **Gleichstand in der K.-o.-Runde:** Entscheidungssatz bis 15, bei Spielen auf Zeit wahlweise ein einzelner Entscheidungsball.

### Weitere Vorlagen

| Sportart        | Spielweise                 | Tabellenpunkte                  | Danach zählt                             |
| --------------- | -------------------------- | ------------------------------- | ---------------------------------------- |
| Beachvolleyball | 2 Gewinnsätze bis 21       | Sieg 2                          | Siege, Satz- und Balldifferenz           |
| Fußball         | 1 x 12 Minuten             | 3/1/0                           | Tordifferenz, Tore, direkter Vergleich   |
| Handball        | 2 x 10 Minuten             | 2/1/0                           | direkter Vergleich, Tordifferenz, Tore   |
| Basketball      | 2 x 10 Minuten, kein Remis | Sieg 2                          | direkter Vergleich, Korbdifferenz, Körbe |
| Badminton       | 2 Gewinnsätze bis 15       | Sieg 1                          | Siege, Satz- und Balldifferenz           |
| Tischtennis     | 3 Gewinnsätze bis 11       | Sieg 1                          | Siege, Satz- und Balldifferenz           |
| Andere          | mit Toren oder mit Sätzen  | wie Fußball oder wie Volleyball | wie Fußball oder wie Volleyball          |

Badminton zählt nach der Regel, die der Weltverband ab 4. Januar 2027 vorsieht. Wer nach alter Regel spielt, stellt 21 ein.

**Tore:** Ein Unentschieden ist in der Gruppe je nach Einstellung erlaubt, in der K.-o.-Runde nie. Tore einer Verlängerung gehören ins Ergebnis. Ein Entscheidungsschießen wird getrennt eingetragen und zählt nicht zur Tordifferenz.

Diese Werte sind ein Vorschlag für ein eigenes Turnier und nicht mit der Spielordnung des Verbands abgeglichen.

**Vorschlag: Die Spielweise gilt pro Phase, nicht pro Turnier.** So läuft die Vorrunde auf Zeit und das Finale auf zwei Gewinnsätze. Innerhalb einer Gruppe spielen alle gleich, sonst wären die Ergebnisse nicht vergleichbar. In der K.-o.-Runde darf sich die Spielweise von Runde zu Runde unterscheiden.

**Vorschlag: Die App druckt ein Regelblatt.** Weil es keine Ausschreibung gibt, erzeugt sie aus den Einstellungen eine Seite für die Teams: Spielweise, Tabellenpunkte, Reihenfolge bei Gleichstand, Einsätze als Schiedsgericht.

## 5. Turnierformen

| Form              | Regeln                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| Jeder gegen jeden | Eine Gruppe, wahlweise mit Rückrunde.                                                                        |
| Gruppen + K.-o.   | Gruppen nach Setzplatz oder Los, dann Überkreuzspiele. Wahlweise beste Gruppendritte und Platzierungsspiele. |
| Reines K.-o.      | Setzliste, Freilose für die Topgesetzten, Spiel um Platz 3, wahlweise Trostrunde.                            |
| Schweizer System  | Feste Rundenzahl, Paarung nach Tabellenstand ohne Wiederholung. Bei ungerader Zahl ein Freilos pro Runde.    |

**Beste Gruppendritte:** Die App vergleicht die ersten Nichtqualifizierten aller Gruppen mit den Tabellenregeln, ohne direkten Vergleich. Bei verschieden großen Gruppen zählt der Durchschnitt je Spiel. Gelost wird nur, wenn ein Gleichstand über das Weiterkommen entscheidet. Im ersten K.-o.-Spiel trifft niemand auf die eigene Gruppe, soweit das möglich ist.

**Trostrunde:** Sie beginnt mit den Verlierern der ersten Runde. Gibt es Freilose, kommen die Verlierer der zweiten Runde dazu. So hat ab fünf Teams jedes mindestens zwei Spiele.

**Schweizer System:** In Runde 1 spielt die obere gegen die untere Hälfte der Setzliste. Danach treffen Nachbarn in der Tabelle aufeinander. Möglich sind höchstens halb so viele Runden wie Teams, denn bis dahin findet sich immer eine Auslosung ohne Wiederholung. Ein Freilos zählt als Sieg ohne Tore oder Bälle, und kein Team bekommt zwei. Nach den Punkten zählen die Punkte der Gegner.

**Besonderheit beim Schweizer System:** Paarungen stehen erst fest, wenn die vorige Runde beendet ist. Der Zeitplan reserviert vorab alle Zeiten und Felder und rechnet mit Losen statt Teams. Beim Auslosen verteilt die App die Paarungen so, dass möglichst niemand zweimal hintereinander spielt und alle ähnlich oft pfeifen. Der Aushang wird deshalb nach jeder Runde neu gedruckt.

### Was passt in einen Tag?

Gerechnet für das erste Turnier mit 16 Teams auf 3 Feldern. Eine Runde sind drei gleichzeitige Spiele. Zusätzliche Pausen, etwa vor dem Finale, kommen noch dazu.

| Turnierform                                    | Spiele | Runden | Takt 30 min | Takt 45 min | Takt 60 min |
| ---------------------------------------------- | ------ | ------ | ----------- | ----------- | ----------- |
| Reines K.-o. mit Spiel um Platz 3              | 16     | 6      | 3:00        | 4:30        | 6:00        |
| 4 Vierergruppen, dann Viertelfinale bis Finale | 32     | 12     | 6:00        | 9:00        | 12:00       |
| Schweizer System, 5 Runden                     | 40     | 15     | 7:30        | 11:15       | 15:00       |
| 4 Vierergruppen, dann alle Plätze ausgespielt  | 48     | 16     | 8:00        | 12:00       | 16:00       |
| 2 Achtergruppen, dann Halbfinale und Finale    | 60     | 21     | 10:30       | 15:45       | 21:00       |
| Jeder gegen jeden                              | 120    | 40     | 20:00       | 30:00       | 40:00       |

**Empfehlung für das erste Turnier: 4 Vierergruppen und alle Plätze ausspielen, auf Zeit gespielt.** Jedes Team hat dann genau 6 Spiele, und der Tag dauert rund 8 Stunden plus Pausen.

Gemischte Spielweisen passen ebenfalls in einen Tag:

| Vorrunde in 4 Vierergruppen auf Zeit, danach                                              | Dauer ohne zusätzliche Pausen |
| ----------------------------------------------------------------------------------------- | ----------------------------- |
| alle Plätze auf Zeit, nur das Finale auf zwei Gewinnsätze                                 | höchstens 8:30                |
| Viertelfinale bis Finale auf zwei Gewinnsätze, übrige Teams sind nach der Vorrunde fertig | höchstens 8:00                |

Durchgehend zwei Gewinnsätze passen an einem Tag nur beim reinen K.-o. Für alles andere braucht man dann zwei Spieltage.

## 6. Zeit- und Feldplan

**Muss immer gelten**

- Ein Feld hat höchstens ein Spiel zur selben Zeit.
- Ein Team spielt oder pfeift, nie beides gleichzeitig.
- Ein Spiel beginnt erst, wenn die Spiele beendet sind, aus denen sich seine Teilnehmer ergeben.
- Die eingestellte Mindestpause wird eingehalten.
- Ein Spiel passt ganz in einen Spieltag.

**Soll möglichst gelten**

- wenige Spiele direkt hintereinander, aber auch keine langen Leerzeiten
- gleich viele Schiedsrichtereinsätze für alle
- das Finale läuft allein (abschaltbar, wenn die Zeit knapp ist)

Verletzt eine Änderung von Hand eine Muss-Regel, zeigt die App das am Spiel an.

**Schiedsrichter gehören in den Plan, nicht dahinter.** Weil die Teams selbst pfeifen, bindet jedes Spiel drei Teams. Bei 16 Teams und 3 Feldern sind 9 Teams beschäftigt und 7 frei, das geht gut auf. Mehr als 5 Felder wären mit 16 Teams nicht möglich.

In der Probe für 4 Vierergruppen spielte in der Gruppenphase kein Team zweimal hintereinander.

**Der Plan rechnet in Minuten, nicht in festen Runden.** Spiele dürfen unterschiedlich lang sein, deshalb hat jedes Spiel seine eigene Dauer und jedes Feld seinen eigenen Ablauf. Sind alle Spiele gleich lang, ergibt sich der gewohnte gemeinsame Takt von selbst.

**Mehrere Spieltage:** Eine Phase kann am nächsten Tag weitergehen. Die Leitung legt fest, welche Phase an welchem Tag beginnt, zum Beispiel Gruppen am Samstag und K.-o. am Sonntag.

**Verfahren (umgesetzt):** Die App erzeugt in höchstens etwa 1,5 Sekunden viele Pläne und behält den besten. Ein spezielles Optimierungsprogramm ist nicht nötig.

Ergebnis für das erste Turnier mit 4 Vierergruppen, allen Platzierungsspielen, Takt 30 Minuten und Beginn um 9:00:

| Kennzahl                          | Wert                                              |
| --------------------------------- | ------------------------------------------------- |
| Ende                              | 17:30, das Finale läuft allein                    |
| Einsätze als Schiedsgericht       | 2 bis 4 pro Team, je nach Verlauf der K.-o.-Runde |
| Zwei Spiele ohne Pause dazwischen | einmal im ganzen Turnier                          |

**Bearbeiten von Hand:** Spiele lassen sich mit der Maus tauschen oder auf freie Stellen ziehen. Uhrzeit, Feld und Schiedsgericht sind auch einzeln änderbar. Passt das Schiedsgericht danach nicht mehr, rückt ein freies Team nach. Die Spielnummern bleiben dabei gleich.

**Pausen:** Ohne Angabe plant die App keine Mindestpause und keine Mittagspause. Beides ist pro Turnier einstellbar.

**Gut zu wissen:** Die App rechnet damit, dass eine Gruppentabelle sofort nach dem letzten Gruppenspiel feststeht. Wer dafür Luft möchte, trägt eine Pause ein oder wählt einen längeren Takt.

## 7. Turniertag

### Verzug

Die App vergleicht geplante und tatsächliche Zeiten und zeigt das neue voraussichtliche Ende. Drei Maßnahmen stehen zur Wahl:

- **Verschieben:** offene Spiele rücken nach hinten, Felder und Reihenfolge bleiben.
- **Kürzen:** kürzere Spielzeit oder weniger Sätze für die noch offenen Spiele. Innerhalb einer Gruppe warnt die App, weil die Ergebnisse dann nicht mehr vergleichbar sind.
- **Neu verteilen:** offene Spiele werden neu geplant, etwa wenn ein Feld ausfällt.

**Woran die App Verzug erkennt:** an der Uhr des Laptops und daran, wann Ergebnisse eingetragen werden. Niemand muss Spiele starten oder stoppen. Der Wert ist deshalb eine Schätzung und im Dialog änderbar. Voraussetzung ist ein Datum am Spieltag, ohne Datum zeigt die App Verzug erst nach dem ersten Ergebnis des Tages.

**Verschieben** trifft das nächste Spiel jedes Felds, alle weiteren weichen nur aus, soweit nötig. Lücken und Pausen fangen Verzug auf. **Kürzen** lässt laufende Spiele und Runden mit eigener Spielweise, etwa das Finale, unverändert. Beim **Neuverteilen** bleiben gespielte und laufende Spiele, wie sie sind, und die Spielnummern gelten weiter.

**Der Plan ändert sich nie von selbst.** Die App zeigt vorher, welche Spiele sich ändern, und erst die Turnierleitung übernimmt es. Jeder Aushang mit Zeiten trägt Nummer und Uhrzeit ("Stand 3, 13:40"), damit alte Ausdrucke erkennbar sind. Eine neue Nummer gibt es nur, wenn sich der Plan geändert hat. Tabellen und Regelblatt nennen den Zeitpunkt des Drucks.

### Ausfall eines Teams

| Zeitpunkt          | Vorschlag                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| Vor Beginn         | Team entfernen oder ersetzen, Plan neu erzeugen.                                                          |
| In der Gruppe      | Alle Spiele des Teams zählen nicht, oder nur die offenen werden als verloren gewertet. Die Leitung wählt. |
| In der K.-o.-Runde | Der Gegner kommt weiter.                                                                                  |
| Schweizer System   | Gespielte Ergebnisse bleiben, das Team wird nicht mehr gelost.                                            |

Offene Schiedsrichtereinsätze des Teams werden neu vergeben. Alle anderen Spiele behalten ihre Zeiten, bis die Leitung den Plan anpasst.

Fällt ein Team in der Gruppe aus, rückt es in beiden Fällen ans Tabellenende. "Verloren" heißt: alle Sätze zu null bis zur eingestellten Satzpunktzahl, auch bei Sätzen auf Zeit. Ein Ausfall lässt sich zurücknehmen.

### Korrekturen

Jede Eingabe lässt sich rückgängig machen. Ändert eine Korrektur die Gruppenplatzierung, obwohl die K.-o.-Runde schon läuft, warnt die App und ändert keine begonnenen Spiele.

### Anzeige

- **Aushang (A4/A3):** Gesamtplan, Plan pro Feld, Plan pro Team, Tabellen, Turnierbaum, leere Spielberichte.
- **Beamer:** eigenes Fenster mit laufenden Spielen, nächsten Spielen, Tabellen, K.-o.-Runde und am Ende dem Endstand, alle 15 Sekunden im Wechsel. Leertaste hält an, Pfeiltasten blättern, F schaltet auf Vollbild. Aktualisiert sich bei jeder Eingabe.

## 8. Technik

Das vorhandene Gerüst (Quasar, Vue, TypeScript, Pinia) passt und bleibt.

| Thema        | Vorschlag                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| Auslieferung | Installierbare Web-App (PWA): einmal mit Internet öffnen, danach offline nutzbar. Bereitstellung über GitHub Pages. |
| Speicherung  | Im Browser (IndexedDB) nach jeder Eingabe. Zusätzlich eine Sicherungsdatei auf dem Laptop.                          |
| Beamer       | Zweites Browserfenster auf demselben Gerät, Abgleich ohne Server.                                                   |
| Aufbau       | Turnierlogik in `src/domain/` als reines TypeScript ohne Oberfläche, dadurch einzeln testbar.                       |
| Tests        | Vitest für Auslosung, Tabellen und Zeitplan. Das sind die Stellen, an denen Fehler ein Turnier kosten.              |
| Sprache      | Deutsch als Standard, Texte über das vorhandene vue-i18n.                                                           |

Der Offline-Betrieb ist umgesetzt und in Chromium geprüft: Die App startet ohne Server und plant auch ohne. Eine neue Version wartet, bis die Leitung sie übernimmt, damit sich während eines Turniers nichts ändert. Veröffentlicht wird sie über GitHub Pages bei jedem Push auf `main`.

**Risiko Datenverlust:** Browser dürfen gespeicherte Daten löschen, und der Testbrowser hat dauerhaften Speicher nicht zugesagt. Chrome erlaubt einer Web-App aber, in eine einmal ausgewählte Datei zu schreiben. Vorschlag: Die Leitung wählt beim Anlegen eine Sicherungsdatei, und die App aktualisiert sie nach jeder Eingabe. Das ist erprobt und umgesetzt: Nach einem Neustart des Browsers genügt ein Klick auf "Zulassen", dann schreibt die App weiter. Eine Desktop-App (Electron) ist dafür nicht nötig.

**Datenschutz:** Das Repository ist öffentlich. Teilnehmerdaten bleiben auf dem Gerät und kommen nicht ins Repository, auch nicht als Testdaten.

## 9. Etappen

Version 1 ist umfangreich. Vorschlag: vier Etappen, jede für sich benutzbar.

1. **Turnierkern (umgesetzt):** Turnier und Teilnehmer anlegen, Vorlage Volleyball mit allen drei Spielweisen, jeder gegen jeden, Gruppen + K.-o. mit Platzierungsspielen, reines K.-o., Ergebnisse, Tabellen, Speichern und Sicherungsdatei.
2. **Planung (umgesetzt):** Zeit- und Feldplan mit pfeifenden Teams, mehrere Spieltage, Bearbeiten von Hand, Aushang und Regelblatt, offline nutzbare App. _Ab hier für das erste Turnier brauchbar._
3. **Turniertag (umgesetzt):** Verzug, Ausfälle, Beamer.
4. **Ausbau (umgesetzt):** Schweizer System, Vorlagen für weitere Sportarten, Trostrunde, beste Gruppendritte.

Das Schweizer System steht hinten, weil es als einzige Form eine eigene Planungslogik braucht und für das erste Turnier nicht nötig ist.

## 10. Offene Fragen

1. **Termin:** Sobald er feststeht, richten wir die Etappen danach aus.
2. **Pausen:** Wie viel Pause braucht ein Team mindestens zwischen zwei Spielen, und gibt es eine Mittagspause? Bis dahin gilt: keine, beides ist einstellbar.
