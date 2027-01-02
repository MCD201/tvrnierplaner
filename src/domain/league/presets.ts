import { defaultMode, defaultTableRules, emptyNotice } from "../sports";
import type { PlayMode, PlayModeKind, Sport, TableRules } from "../types";
import { LEAGUE_VERSION, type League } from "./types";

const goals = (
  periods: number,
  setMinutes: number,
  /** Hallenzeit eines Spiels */
  minutes: number,
  /** Tore bei kampflosem Sieg */
  setTarget: number,
  draws = true
): PlayMode => ({
  kind: "goals",
  sets: periods,
  setMinutes,
  setTarget,
  deciderTarget: 1,
  minutes,
  draws
});

const sets = (sport: Sport, setsToWin: number, minutes: number): PlayMode => ({
  ...defaultMode(sport, "bestOf"),
  sets: setsToWin,
  minutes
});

/**
 * Startwerte für ein ganzes Ligaspiel, die erste Spielweise ist voreingestellt.
 * Mannschaftskämpfe im Badminton und Tischtennis zählen gewonnene Einzelspiele
 * und verhalten sich damit wie Tore.
 */
const MODES: Record<Sport, PlayMode[]> = {
  volleyball: [sets("volleyball", 3, 150)],
  beachVolleyball: [sets("beachVolleyball", 2, 60)],
  football: [goals(2, 45, 120, 2)],
  handball: [goals(2, 30, 90, 1)],
  basketball: [goals(4, 10, 120, 20, false)],
  badminton: [goals(1, 180, 180, 8), sets("badminton", 2, 60)],
  tableTennis: [goals(1, 180, 180, 9), sets("tableTennis", 3, 60)],
  otherGoals: [goals(2, 30, 90, 1)],
  otherSets: [sets("otherSets", 3, 120)]
};

export const leagueModeKinds = (sport: Sport): PlayModeKind[] =>
  MODES[sport].map(mode => mode.kind);

export function leagueMode(sport: Sport, kind?: PlayModeKind): PlayMode {
  const modes = MODES[sport];
  return { ...(modes.find(mode => mode.kind === kind) ?? modes[0]!) };
}

/** Mannschaftskämpfe brauchen die Regeln für Tore, weil sie remis enden können */
export function leagueTableRules(sport: Sport, mode: PlayMode): TableRules {
  return mode.kind === "goals" && leagueModeKinds(sport).length > 1
    ? { ...defaultTableRules("otherGoals"), winClear: 2, setDraw: 1 }
    : defaultTableRules(sport);
}

export function applyLeagueMode(l: League, mode: PlayMode): void {
  if (mode.kind !== l.mode.kind) l.tableRules = leagueTableRules(l.sport, mode);
  l.mode = mode;
}

/** Wechselt die Sportart und setzt Spielweise und Tabellenregeln zurück */
export function applyLeagueSport(l: League, sport: Sport): void {
  l.sport = sport;
  l.mode = leagueMode(sport);
  l.tableRules = leagueTableRules(sport, l.mode);
}

export function createLeague(
  name: string,
  id: string,
  now: string,
  sport: Sport
): League {
  const mode = leagueMode(sport);
  return {
    schemaVersion: LEAGUE_VERSION,
    id,
    name,
    sport,
    from: null,
    to: null,
    legs: 2,
    blocked: [],
    venues: [],
    teams: [],
    mode,
    tableRules: leagueTableRules(sport, mode),
    fixtures: null,
    appointments: {},
    moved: {},
    results: {},
    forfeits: {},
    penalties: [],
    withdrawals: {},
    playoffs: null,
    lots: {},
    notice: emptyNotice(),
    createdAt: now,
    updatedAt: now
  };
}
