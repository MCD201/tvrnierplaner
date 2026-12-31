# TVRnierplaner (tvrnierplaner)

Turnierplaner für mehrere Sportarten, zuerst für Volleyball. Was die App können soll, steht im [Konzept](docs/konzept.md).

Umgesetzt ist Etappe 1: Teams, Auslosung, Ergebnisse, Tabellen, K.-o.-Runde, Endstand und Sicherungsdatei. Zeitplan, Schiedsrichter und Aushang folgen in Etappe 2.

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
- `src/stores/tournament.ts`: das offene Turnier, Speichern und Rückgängig
- `src/services/`: Speicherung im Browser und Sicherungsdatei
- `src/pages/`: Seiten, der Dateiname bestimmt die Adresse
- `src/i18n/de-DE/`: alle Texte der Oberfläche

## Bauen

```bash
npm run build
```

Die Konfiguration steht in `quasar.config.ts`, siehe [Quasar-Dokumentation](https://v2.quasar.dev/quasar-cli-vite/quasar-config-file).
