# TVRnierplaner (tvrnierplaner)

Turnierplaner für mehrere Sportarten, zuerst für Volleyball. Was die App können soll, steht im [Konzept](docs/konzept.md), der Ligabetrieb hat ein [eigenes](docs/liga.md).

Umgesetzt sind alle vier Etappen des Konzepts: Teams, Auslosung, Zeitplan mit pfeifenden Teams, Ergebnisse, Tabellen, K.-o.-Runde, Endstand, Aushang mit Spielberichten und Regelblatt, Sicherungsdatei, Offline-Betrieb, Umplanen bei Verzug und Feldausfall, Ausfall von Teams und eine Anzeige für den Beamer. Dazu kommen das Schweizer System, eine Trostrunde, beste Gruppendritte und Vorlagen für neun Sportarten.

Der Ligabetrieb ist umgesetzt: Saison, Hallen, Teams mit Heimzeiten und Sperrterminen, Terminplan, Ergebnisse, Tabelle und Druck, dazu Verlegungen mit Terminvorschlägen, kampflose Wertung, Punktabzug, Rückzug, Kalenderdateien, Play-offs und Statistiken.

## Einrichten und starten

```bash
npm install
```

```bash
npm run dev
```

Die App öffnet sich im Browser. Am besten Chrome verwenden, nur dort wird die Sicherungsdatei nach jeder Eingabe automatisch geschrieben.

## Prüfen

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run lint:check
```

`npm run lint` formatiert den Code und behebt, was sich automatisch beheben lässt.

## Aufbau

- `src/domain/`: Turnierlogik ohne Oberfläche, mit Tests. Gespeichert werden nur Eingaben und Auslosung, alles andere berechnet `view.ts`.
- `src/domain/planner.ts`: erstellt den Zeitplan. `plan.ts` prüft jeden Plan unabhängig davon und ändert ihn von Hand.
- `src/domain/swiss.ts`: Auslosung der Runden im Schweizer System
- `src/domain/live.ts`: Turniertag. Schätzt den Verzug, verschiebt, kürzt und verteilt offene Spiele neu, trägt Ausfälle ein.
- `src/domain/upgrade.ts`: hebt gespeicherte Turniere und Sicherungen auf das aktuelle Datenformat. Bei jeder Änderung an `types.ts` mitziehen, die gespeicherte Daten betrifft.
- `src/domain/league/`: Ligabetrieb mit eigenem Datenmodell. `planner.ts` erstellt den Terminplan, `check.ts` prüft ihn unabhängig davon.
- `src/stores/document.ts`: Speichern, Sicherung und Rückgängig, gemeinsam für `tournament.ts` und `league.ts`
- `src/services/`: Speicherung im Browser und Sicherungsdatei
- `src/pages/`: Seiten, der Dateiname bestimmt die Adresse
- `src/pages/beamer/`: Anzeige für den Beamer, liest nur und folgt dem Hauptfenster
- `src/components/print/`: Druckansichten für den Aushang
- `src-pwa/`: Offline-Betrieb und Angaben zur Installation
- `src/i18n/de-DE/`: alle Texte der Oberfläche

## Bauen

```bash
npm run build
```

Das Ergebnis liegt in `dist/pwa` und läuft nach dem ersten Öffnen auch ohne Internet. So lässt es sich lokal ausprobieren:

```bash
npm run preview
```

Jeder Push auf `main` prüft, baut und veröffentlicht die App unter <https://mcd201.github.io/tvrnierplaner/>. Weil sie dort in einem Unterordner liegt, muss er beim Bauen bekannt sein:

```bash
PUBLIC_PATH=/tvrnierplaner/ npm run build
```

Eine neue Version übernimmt nie von selbst, sondern erst nach einem Klick auf "Jetzt wechseln". Turniere liegen im Browser unter der jeweiligen Adresse. Beim Umzug auf eine andere Adresse die Sicherungsdatei mitnehmen.

Die Konfiguration steht in `quasar.config.ts`, siehe [Quasar-Dokumentation](https://v2.quasar.dev/quasar-cli-vite/quasar-config-file).
