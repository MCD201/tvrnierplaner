/**
 * Datenmodell eines Turniers.
 *
 * Gespeichert werden nur Eingaben und die Auslosung. Tabellen, Teilnehmer
 * späterer Spiele und Platzierungen werden immer daraus berechnet (view.ts).
 */

export const SCHEMA_VERSION = 1;

export interface Team {
  id: string;
  name: string;
  /** Setzplatz, 1 ist am stärksten. null: ungesetzt, wird gelost. */
  seed: number | null;
}

/** timed: Sätze auf Zeit, fixed: feste Satzzahl, bestOf: Gewinnsätze */
export type PlayModeKind = "timed" | "fixed" | "bestOf";

export interface PlayMode {
  kind: PlayModeKind;
  /** Anzahl der Sätze, bei bestOf die Anzahl der nötigen Gewinnsätze */
  sets: number;
  /** Punkte bis zum Satzgewinn, bei timed ohne Bedeutung */
  setTarget: number;
  /** Punkte im Entscheidungssatz, bei timed ohne Bedeutung */
  deciderTarget: number;
  /** Takt: Minuten von Spielbeginn zu Spielbeginn auf einem Feld */
  minutes: number;
}

/** Runden der Hauptrunde, die eine eigene Spielweise haben können */
export const KO_STAGES = ["r32", "r16", "qf", "sf", "third", "final"] as const;
export type KoStage = (typeof KO_STAGES)[number];

export const CRITERIA = [
  "points",
  "wins",
  "setDiff",
  "ballDiff",
  "setRatio",
  "ballRatio",
  "headToHead"
] as const;
export type Criterion = (typeof CRITERIA)[number];

export interface TableRules {
  /** Tabellenpunkte je Satz bei timed und fixed */
  setWin: number;
  setDraw: number;
  /** Tabellenpunkte je Spiel bei bestOf, "narrow" heißt mit Entscheidungssatz */
  winClear: number;
  winNarrow: number;
  lossNarrow: number;
  lossClear: number;
  /** Reihenfolge bei der Platzierung, danach entscheidet das Los */
  order: Criterion[];
}

export type FormatKind = "roundRobin" | "groupsKnockout" | "knockout";

/** none: nur Sieger spielen weiter, third: plus Platz 3, all: alle Plätze */
export type Placement = "none" | "third" | "all";

export interface Format {
  kind: FormatKind;
  /** 1: einfache Runde, 2: mit Rückrunde */
  legs: 1 | 2;
  groupCount: number;
  /** Teams pro Gruppe, die in die Hauptrunde kommen */
  qualifiers: number;
  placement: Placement;
}

/** Ein Platz in einem Spiel: ein Team oder ein Verweis auf ein Ergebnis */
export type Slot =
  | { kind: "team"; teamId: string }
  | { kind: "rank"; groupId: string; rank: number }
  | { kind: "winner"; matchId: string }
  | { kind: "loser"; matchId: string };

export interface GroupMatch {
  id: string;
  number: number;
  phase: "group";
  groupId: string;
  round: number;
  slots: [Slot, Slot];
}

export interface KnockoutMatch {
  id: string;
  number: number;
  phase: "knockout";
  /** Runde innerhalb der K.-o.-Phase, beginnt bei 1 */
  round: number;
  /** Bester und schlechtester Platz, um den es noch geht */
  bestPlace: number;
  worstPlace: number;
  /** Teilnehmerplätze dieser Runde mit Freilosen: 2 Finale, 4 Halbfinale usw. */
  size: number;
  /** Position innerhalb der Runde dieses Teilbaums, für die Darstellung */
  index: number;
  slots: [Slot, Slot];
}

export type Match = GroupMatch | KnockoutMatch;

export interface Group {
  id: string;
  teamIds: string[];
}

/** Endplatzierung: wer auf `slot` steht, belegt Platz from bis to */
export interface Placing {
  from: number;
  to: number;
  slot: Slot;
}

export type SetScore = [number, number];

export interface MatchResult {
  sets: SetScore[];
  /** Wer tatsächlich gespielt hat. Bleibt auch bei Korrekturen davor bestehen. */
  teamIds: [string, string];
}

export interface Draw {
  groups: Group[];
  matches: Match[];
  placings: Placing[];
}

export interface Tournament {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  name: string;
  sport: "volleyball";
  courts: number;
  teams: Team[];
  format: Format;
  groupMode: PlayMode;
  knockoutMode: PlayMode;
  /** Abweichende Spielweise für einzelne Runden der Hauptrunde */
  stageModes: Partial<Record<KoStage, PlayMode>>;
  tableRules: TableRules;
  /** null: noch nicht ausgelost */
  draw: Draw | null;
  results: Record<string, MatchResult>;
  /** Losentscheide: sortierte Team-IDs als Schlüssel, geloste Reihenfolge als Wert */
  lots: Record<string, string[]>;
  createdAt: string;
  updatedAt: string;
}
