# Konzept Ligabetrieb

Stand: Entwurf 4, alle drei Etappen sind umgesetzt. Ergänzt das [Konzept für Turniere](konzept.md).

- **Entschieden** heißt: so abgesprochen.
- **Vorschlag** heißt: noch nicht abgesprochen, kann sich ändern.

## 1. Entschieden

| Thema          | Entscheidung                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| Spielbetrieb   | Jedes Spiel einzeln, mit Heimteam und Auswärtsteam                                                                |
| Termine        | Die App plant alle Spiele mit Datum und Uhrzeit                                                                   |
| Heimspiele     | Jedes Team hat eine oder mehrere feste Zeiten pro Woche, dazu Sperrtermine                                        |
| Hallen         | Teams können sich eine Halle teilen. Die App verhindert Überschneidungen.                                         |
| Umfang         | Eine Liga pro Saison, danach wahlweise Play-offs                                                                  |
| Play-offs      | Ein Spiel, Hin- und Rückspiel oder Serie, alles wählbar                                                           |
| Nutzung        | Nur die Ligaleitung arbeitet mit der App, auf einem Gerät. Teams bekommen Plan und Tabelle gedruckt oder als PDF. |
| Schiedsgericht | Läuft außerhalb der App                                                                                           |

**Nicht enthalten:** mehrere Staffeln, Auf- und Abstieg, Spielerlisten, Ergebnismeldung durch Teams, Live-Ansicht im Internet.

## 2. Ablauf aus Sicht der Ligaleitung

1. **Anlegen:** Name, Sportart, erster und letzter Tag der Saison, mit oder ohne Rückrunde.
2. **Hallen und Teams:** Hallen mit Zahl der Felder erfassen, je Team Halle, Heimzeiten und Sperrtermine.
3. **Terminplan erstellen:** Die App zeigt vorher, ob die Wochen reichen, und danach, was nicht passt.
4. **Saison:** Ergebnisse eintragen, Spiele verlegen, Tabelle drucken oder als PDF weitergeben.
5. **Play-offs:** Nach dem letzten Spiel setzt die App die Teams nach Tabellenplatz ein.

## 3. Terminplan

**Vorschlag.** Ein Spieltag ist eine Kalenderwoche, kein einzelnes Datum. Jedes Spiel liegt auf einer Heimzeit des Heimteams in dieser Woche.

Das gilt immer:

- Ein Spiel liegt auf einer Heimzeit des Heimteams und im Zeitraum der Saison.
- Kein Spiel liegt auf einem Sperrtermin der Liga, der Halle oder eines der beiden Teams.
- In einer Halle laufen nie mehr Spiele gleichzeitig, als Felder frei sind.
- Ein Team spielt höchstens einmal pro Tag.

Das versucht die App so gut wie möglich:

- höchstens ein Spiel pro Team und Woche
- Heim- und Auswärtsspiele im Wechsel
- Teams mit gemeinsamer Halle haben in verschiedenen Wochen Heimspiel
- die Rückrunde beginnt erst nach der Hinrunde
- freie Wochen verteilen sich über die Saison und dienen als Reserve zum Nachholen

Findet die App für ein Spiel keinen erlaubten Termin, bleibt es offen und steht mit Grund in einer Liste. Sie bricht keine Regel stillschweigend.

So viele Wochen braucht eine Saison mindestens:

| Teams | Nur Hinrunde | Mit Rückrunde |
| ----- | ------------ | ------------- |
| 6     | 5            | 10            |
| 8     | 7            | 14            |
| 10    | 9            | 18            |
| 12    | 11           | 22            |

Bei ungerader Zahl ist pro Woche ein Team spielfrei, die Saison dauert so lange wie mit einem Team mehr.

Vor dem Planen zeigt die App, wie viele Wochen nötig und vorhanden sind und ob eine Halle zu wenig Platz für alle Heimspiele hat. Von Hand geänderte Termine prüft sie nach denselben Regeln, lässt sie aber zu. Neu erstellen lässt sich der Plan nur, solange es keine Ergebnisse gibt.

### Startwerte je Sportart

Alle Werte sind Vorschläge und änderbar. Die Hallenzeit reicht vom Spielbeginn bis zum nächsten möglichen Spiel auf demselben Feld.

| Sportart        | Spielweise                          | Hallenzeit          |
| --------------- | ----------------------------------- | ------------------- |
| Volleyball      | 3 Gewinnsätze                       | 150 Minuten         |
| Beachvolleyball | 2 Gewinnsätze                       | 60 Minuten          |
| Fußball         | 2 x 45 Minuten                      | 120 Minuten         |
| Handball        | 2 x 30 Minuten                      | 90 Minuten          |
| Basketball      | 4 x 10 Minuten                      | 120 Minuten         |
| Badminton       | Mannschaftskampf oder 2 Gewinnsätze | 180 oder 60 Minuten |
| Tischtennis     | Mannschaftskampf oder 3 Gewinnsätze | 180 oder 60 Minuten |

Beim Mannschaftskampf trägt man nur das Gesamtergebnis ein, zum Beispiel 9:5.

## 4. Während der Saison

- **Verlegen:** Die App schlägt bis zu sechs freie Heimzeiten vor, an denen beide Teams und die Halle können, möglichst nah am bisherigen Termin. Nachteile wie ein zweites Spiel in der Woche stehen dabei. Jeder andere Termin lässt sich von Hand eintragen. Das alte Datum bleibt in Plan und Druck sichtbar. Vor dem ersten Aushang und dem ersten Ergebnis gilt eine Änderung noch nicht als Verlegung, das ist umschaltbar. Alle anderen Spiele behalten ihren Termin.
- **Nicht angetreten:** Das Spiel wird kampflos gewertet, mit dem Ergebnis aus der Vorlage der Sportart. Ein schon eingetragenes Ergebnis wird dabei ersetzt.
- **Punktabzug:** je Team möglich, mit Begründung unter der Tabelle.
- **Rückzug eines Teams:** Hat das Team weniger als die Hälfte seiner Spiele bestritten, zählen alle nicht. Sonst bleiben die gespielten, und die offenen werden kampflos gewertet. Die App schlägt das vor, die Leitung entscheidet. Das Team steht danach am Tabellenende.
- **Tabelle:** wie im Turnier nach den Regeln der Sportart, zusätzlich Heim- und Auswärtstabelle und der Stand nach jedem Spieltag. Diese Ausschnitte sind nur zur Ansicht: Heim- und Auswärtstabelle rechnen ohne Punktabzüge, und gelost wird nur in der Gesamttabelle.

## 5. Play-offs

- Teilnehmer sind die ersten 2, 4 oder 8 der Tabelle. Der Erste trifft auf den Letzten des Feldes, der Zweite auf den Vorletzten. Zurückgezogene Teams rücken nicht mit ein.
- Die Austragung ist je Runde wählbar, zum Beispiel Halbfinale mit Hin- und Rückspiel und Finale als Serie. Ein Spiel um Platz 3 gibt es nicht.

| Austragung             | Heimrecht                                                         | Entscheidung                                                                                                                                     |
| ---------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ein Spiel              | besser platziertes Team                                           | Sieg                                                                                                                                             |
| Hin- und Rückspiel     | Rückspiel beim besser platzierten Team                            | Torsportarten: Summe der Tore. Satzsportarten: Tabellenpunkte beider Spiele. Bei Gleichstand eine Entscheidung im Rückspiel, keine Auswärtstore. |
| Serie (2 oder 3 Siege) | im Wechsel, erstes und letztes Spiel beim besser platzierten Team | Wer zuerst die nötigen Siege hat. Nicht mehr nötige Spiele entfallen.                                                                            |

Wer vor dem Terminplan Play-offs einschaltet, bekommt dafür am Saisonende Wochen frei gehalten, eine je möglichem Spiel. Die genauen Termine entstehen, sobald eine Paarung feststeht: der nächste freie Heimtermin nach der vorigen Runde, möglichst mit zwei freien Tagen. Spiele, die nur vielleicht nötig sind, bekommen ebenfalls einen Termin und entfallen, wenn das Duell vorher entschieden ist.

- **Beginn:** Die Leitung startet die Play-offs. Die Setzliste steht danach fest. Ändert sich die Tabelle noch, weist die App darauf hin.
- **Korrekturen:** Ein Ergebnis lässt sich ändern, solange dadurch keine gespielte nächste Runde ungültig wird.
- **Rückzug:** Der Gegner kommt weiter, schon entschiedene Duelle bleiben.

### Wahrscheinlichkeit in der Tabelle

Sind Play-offs eingeschaltet, zeigt die Tabelle ab dem ersten Ergebnis, wie wahrscheinlich jedes Team sie erreicht. Im Druck ist das wählbar. Mit dem Beginn der Play-offs verschwindet die Spalte.

- **Stärke der Teams:** Die App schätzt sie aus der Höhe der Ergebnisse, also aus Toren oder Sätzen, und berücksichtigt dabei die Gegner. Den Heimvorteil schätzt sie aus allen Spielen der Liga. Kampflose Spiele zählen nur für die Tabelle, nicht für die Stärke.
- **Vorsicht am Anfang:** Ohne Ergebnisse gelten alle Teams als gleich stark. Wie unsicher die Schätzung noch ist, geht in die Rechnung ein.
- **Rechnung:** Die App würfelt alle offenen Spiele 4000-mal aus und stellt jedes Mal die Tabelle nach den Regeln der Liga auf. Zufällige Abweichung: etwa ein Prozentpunkt. Gleiche Ergebnisse geben immer gleiche Werte.
- **0 % und 100 %** stehen nur da, wenn es nach Punkten feststeht. Die Prüfung ist vorsichtig und erkennt manche Entscheidung erst etwas später.
- **Grenzen:** Ausfälle, Formschwankungen oder neue Spieler kennt die App nicht.

### Statistiken unter der Tabelle

Ab dem ersten gespielten Spiel gibt es aufklappbare Statistiken, im Druck als eigene Druckart mit wählbaren Bereichen. Sie gelten immer für den aktuellen Stand der Hauptrunde, ohne Play-offs.

| Bereich                   | Inhalt                                                                          |
| ------------------------- | ------------------------------------------------------------------------------- |
| Form und Serien           | Letzte 5 Spiele nach Datum, aktuelle Serie, längste Siegesserie                 |
| Heim und auswärts         | Siegquote und Punkte je Spiel, dazu der Anteil der Heimsiege in der Liga        |
| Angriff und Abwehr        | Tore je Spiel, bei Satzsportarten Bälle je Satz, mit Rangfolge                  |
| Stärke und Restprogramm   | Chance gegen ein mittelstarkes Team, offene Spiele, mittlere Stärke der Gegner  |
| Verlauf der Plätze        | Platz nach jedem Spieltag als Diagramm oder Tabelle, ein Team ist hervorgehoben |
| Kreuztabelle              | Alle Ergebnisse, Heimteams in den Zeilen                                        |
| Rekorde                   | Höchster und knappster Sieg, meiste Tore oder Bälle                             |
| Verteilung der Ergebnisse | Heimsiege, Auswärtssiege, Unentschieden und Satzergebnisse                      |

Kampflose Spiele zählen bei Siegen, Serien und Punkten wie in der Tabelle. Bei Toren, Bällen, Stärke, Rekorden und Verteilung zählen sie nicht, denn dort würden erfundene Ergebnisse das Bild verfälschen.

## 6. Weitergeben

**Vorschlag:** Gesamtspielplan, Plan pro Team, Plan pro Halle, Tabelle mit den letzten Ergebnissen, jeweils als Druck oder PDF. Dazu eine Kalenderdatei pro Team, die sich in die üblichen Kalender auf Handy und Computer einlesen lässt. Sie ist ein fester Stand: Nach einer Verlegung braucht es eine neue Datei.

## 7. Technik

**Vorschlag:** Eine Liga ist ein eigenes Dokument neben dem Turnier. Der Spielbetrieb unterscheidet sich zu stark, um beides in einem Datenmodell zu führen: Datum statt Spieltag und Feld, Heimrecht, Hallen, kein Schiedsgericht, kein Verzug.

- **Gemeinsam:** Sportarten und Vorlagen, Ergebniseingabe, Tabellenberechnung, Sicherungsdatei, Druck, Rückgängig.
- **Neu:** Spielpaarungen mit Heimrecht, Terminplaner, Verlegung, Play-off-Duelle.
- Bestehende Turniere bleiben unverändert. Auf der Startseite wählt man zwischen „Neues Turnier“ und „Neue Liga“.

Weil eine Saison Monate dauert, wird die Sicherungsdatei wichtiger als beim Turnier. Die App erinnert daran, wenn die letzte Sicherung fehlt oder alt ist.

## 8. Etappen

Jede ist für sich benutzbar.

1. **Liga planen und führen (umgesetzt):** Anlegen, Hallen, Teams, Heimzeiten, Sperrtermine, Terminplan, Ergebnisse, Tabelle, Druck. _Ab hier für eine Saison brauchbar._
2. **Saisonbetrieb (umgesetzt):** Verlegen mit Terminvorschlägen, kampflose Wertung, Punktabzug, Rückzug, Heim- und Auswärtstabelle, Kalenderdatei.
3. **Play-offs (umgesetzt):** Ein Spiel, Hin- und Rückspiel, Serie.

## 9. Offene Fragen

1. **Erste Liga:** Welche Sportart, wie viele Teams, wann beginnt und endet die Saison? Bis dahin dient Volleyball mit 8 Teams und Rückrunde als Beispiel.
2. **Spielordnung:** Gibt es für die Liga feste Regeln, etwa zu Rückzug oder Verlegung? Bis dahin gelten die Vorschläge oben.
