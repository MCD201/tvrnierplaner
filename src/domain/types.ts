/**
 * Datenmodell eines Turniers.
 *
 * Gespeichert werden nur Eingaben und die Auslosung. Tabellen, Teilnehmer
 * späterer Spiele und Platzierungen werden immer daraus berechnet (view.ts).
 */

export const SCHEMA_VERSION = 3;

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
  /** Spielzeit je Satz in Minuten, nur bei timed von Bedeutung */
  setMinutes: number;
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
  /** Zeitpunkt der ersten Eingabe, daraus wird der Verzug geschätzt */
  enteredAt: string | null;
}

/**
 * Was mit den Spielen eines ausgefallenen Teams geschieht.
 * void: alle Gruppenspiele zählen nicht, lost: nur die offenen gehen verloren,
 * knockout: Die Gruppe war schon beendet, ihre Tabelle bleibt unverändert.
 * In der K.-o.-Runde kommt immer der Gegner weiter.
 */
export const WITHDRAWALS = ["void", "lost", "knockout"] as const;
export type Withdrawal = (typeof WITHDRAWALS)[number];

export interface Draw {
  groups: Group[];
  matches: Match[];
  placings: Placing[];
}

/** Zeiten sind Minuten seit Mitternacht */
export interface TimeRange {
  from: number;
  to: number;
}

export interface TournamentDay extends TimeRange {
  /** JJJJ-MM-TT, null solange der Termin offen ist */
  date: string | null;
  breaks: TimeRange[];
}

export interface PlanningRules {
  /** Mindestpause eines Teams zwischen zwei eigenen Spielen, in Minuten */
  minRest: number;
  /** Das Finale beginnt erst, wenn alle anderen Spiele beendet sind */
  finalAlone: boolean;
  /** Spieltag, an dem die K.-o.-Runde frühestens beginnt, ab 0 gezählt */
  knockoutDay: number;
}

export interface PlanEntry {
  day: number;
  /** Beginn in Minuten seit Mitternacht */
  start: number;
  minutes: number;
  /** Feld, ab 1 gezählt */
  court: number;
  /** Das Schiedsgericht ist wie die Teams ein Platz */
  referee: Slot | null;
}

export interface Plan {
  entries: Record<string, PlanEntry>;
  /** Von Hand geändert, seit der Plan erstellt wurde */
  edited: boolean;
}

/** Der zuletzt gedruckte Zeitplan, damit alte Aushänge erkennbar sind */
export interface Notice {
  /** 0 solange nichts gedruckt wurde */
  revision: number;
  printedAt: string;
  /** Prüfsumme des gedruckten Plans */
  content: string;
}

export interface Tournament {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  name: string;
  sport: "volleyball";
  courts: number;
  days: TournamentDay[];
  planning: PlanningRules;
  teams: Team[];
  format: Format;
  groupMode: PlayMode;
  knockoutMode: PlayMode;
  /** Abweichende Spielweise für einzelne Runden der Hauptrunde */
  stageModes: Partial<Record<KoStage, PlayMode>>;
  /** Am Turniertag gekürzte Spiele, Schlüssel ist die Spiel-ID */
  matchModes: Record<string, PlayMode>;
  /** Ausgefallene Teams */
  withdrawals: Record<string, Withdrawal>;
  tableRules: TableRules;
  /** null: noch nicht ausgelost */
  draw: Draw | null;
  /** null: noch kein Zeitplan */
  plan: Plan | null;
  notice: Notice;
  results: Record<string, MatchResult>;
  /** Losentscheide: sortierte Team-IDs als Schlüssel, geloste Reihenfolge als Wert */
  lots: Record<string, string[]>;
  createdAt: string;
  updatedAt: string;
}
