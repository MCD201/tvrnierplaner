import type {
  MatchResult,
  Notice,
  PlayMode,
  SetScore,
  Sport,
  TableRules
} from "../types";

/**
 * Datenmodell einer Liga, siehe docs/liga.md. Gespeichert werden Eingaben und
 * der Terminplan. Tabelle und Hinweise werden immer daraus berechnet.
 */

export const LEAGUE_VERSION = 3;
export const MAX_LEAGUE_TEAMS = 24;

/** Erster und letzter Tag, beide eingeschlossen, als JJJJ-MM-TT */
export interface DateRange {
  from: string;
  to: string;
}

export interface Venue {
  id: string;
  name: string;
  address: string;
  /** So viele Spiele können gleichzeitig laufen */
  fields: number;
  blocked: DateRange[];
}

export interface HomeTime {
  /** 0 ist Montag */
  weekday: number;
  /** Beginn in Minuten seit Mitternacht */
  start: number;
}

export interface LeagueTeam {
  id: string;
  name: string;
  venueId: string | null;
  homeTimes: HomeTime[];
  blocked: DateRange[];
}

export interface Fixture {
  id: string;
  number: number;
  /** Spieltag, ab 1 gezählt */
  round: number;
  home: string;
  away: string;
  /** Nur bei Spielen der Play-offs, die werden berechnet und nicht gespeichert */
  playoff?: {
    duelId: string;
    /** Spiel innerhalb des Duells, ab 1 gezählt */
    game: number;
    format: PlayoffFormat;
    /** Findet nur statt, wenn die Serie so lange dauert */
    conditional: boolean;
    /** Das Duell ist vorher entschieden */
    cancelled: boolean;
  };
}

export const PLAYOFF_FORMATS = [
  "single",
  "twoLegs",
  "bestOf3",
  "bestOf5"
] as const;
export type PlayoffFormat = (typeof PLAYOFF_FORMATS)[number];

export interface Playoffs {
  size: 2 | 4 | 8;
  /** Austragung je Runde, das Finale zuletzt */
  formats: PlayoffFormat[];
  /** Teilnehmer nach Tabellenplatz, null vor dem Beginn */
  seeds: string[] | null;
  /** Entscheidung nach Gleichstand aus Hin- und Rückspiel, je Duell */
  deciders: Record<string, SetScore>;
}

export interface Appointment {
  date: string;
  /** Beginn in Minuten seit Mitternacht */
  start: number;
}

/** Punktabzug in der Tabelle */
export interface Penalty {
  id: string;
  teamId: string;
  points: number;
  reason: string;
}

/**
 * Was nach einem Rückzug mit den Spielen des Teams geschieht.
 * void: keines zählt, lost: gespielte zählen, offene gewinnt der Gegner
 */
export type Withdrawal = "void" | "lost";

export interface League {
  schemaVersion: typeof LEAGUE_VERSION;
  id: string;
  name: string;
  sport: Sport;
  /** Zeitraum der Saison, null solange er offen ist */
  from: string | null;
  to: string | null;
  /** 1: nur Hinrunde, 2: mit Rückrunde */
  legs: 1 | 2;
  /** Spielfreie Zeiten der ganzen Liga, etwa Ferien */
  blocked: DateRange[];
  venues: Venue[];
  teams: LeagueTeam[];
  /** minutes ist hier die Hallenzeit eines Spiels */
  mode: PlayMode;
  tableRules: TableRules;
  /** null: noch kein Terminplan */
  fixtures: Fixture[] | null;
  /** Schlüssel ist die Spiel-ID. Fehlt ein Spiel, hat es noch keinen Termin. */
  appointments: Record<string, Appointment>;
  /** Ursprüngliche Termine verlegter Spiele */
  moved: Record<string, Appointment>;
  results: Record<string, MatchResult>;
  /** Kampflos gewertete Spiele, der Wert ist das Siegerteam */
  forfeits: Record<string, string>;
  penalties: Penalty[];
  /** Schlüssel ist die ID des zurückgezogenen Teams */
  withdrawals: Record<string, Withdrawal>;
  /** null: ohne Play-offs */
  playoffs: Playoffs | null;
  /** Losentscheide wie im Turnier */
  lots: Record<string, string[]>;
  notice: Notice;
  createdAt: string;
  updatedAt: string;
}
