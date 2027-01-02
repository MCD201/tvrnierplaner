import type {
  MatchResult,
  Notice,
  PlayMode,
  Sport,
  TableRules
} from "../types";

/**
 * Datenmodell einer Liga, siehe docs/liga.md. Gespeichert werden Eingaben und
 * der Terminplan. Tabelle und Hinweise werden immer daraus berechnet.
 */

export const LEAGUE_VERSION = 1;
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
}

export interface Appointment {
  date: string;
  /** Beginn in Minuten seit Mitternacht */
  start: number;
}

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
  results: Record<string, MatchResult>;
  /** Losentscheide wie im Turnier */
  lots: Record<string, string[]>;
  notice: Notice;
  createdAt: string;
  updatedAt: string;
}
