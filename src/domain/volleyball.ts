import {
  SCHEMA_VERSION,
  type Notice,
  type PlayMode,
  type PlanningRules,
  type PlayModeKind,
  type TableRules,
  type Tournament,
  type TournamentDay
} from "./types";

/** Vorlage Volleyball, siehe docs/konzept.md Abschnitt 4 */
const MODES: Record<PlayModeKind, PlayMode> = {
  timed: {
    kind: "timed",
    sets: 2,
    setMinutes: 12,
    setTarget: 25,
    deciderTarget: 15,
    minutes: 30
  },
  fixed: {
    kind: "fixed",
    sets: 2,
    setMinutes: 12,
    setTarget: 25,
    deciderTarget: 15,
    minutes: 45
  },
  bestOf: {
    kind: "bestOf",
    sets: 2,
    setMinutes: 12,
    setTarget: 25,
    deciderTarget: 15,
    minutes: 60
  }
};

export function defaultMode(kind: PlayModeKind): PlayMode {
  return { ...MODES[kind] };
}

export function defaultTableRules(): TableRules {
  return {
    setWin: 1,
    setDraw: 0.5,
    winClear: 3,
    winNarrow: 2,
    lossNarrow: 1,
    lossClear: 0,
    order: ["points", "wins", "setDiff", "ballDiff", "headToHead"]
  };
}

export function defaultDay(): TournamentDay {
  return { date: null, from: 9 * 60, to: 18 * 60, breaks: [] };
}

export function defaultPlanning(): PlanningRules {
  return { minRest: 0, finalAlone: true, knockoutDay: 0 };
}

export function emptyNotice(): Notice {
  return { revision: 0, printedAt: "", content: "" };
}

export function createTournament(
  name: string,
  id: string,
  now: string
): Tournament {
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    name,
    sport: "volleyball",
    courts: 3,
    days: [defaultDay()],
    planning: defaultPlanning(),
    teams: [],
    format: {
      kind: "groupsKnockout",
      legs: 1,
      groupCount: 4,
      qualifiers: 2,
      placement: "all"
    },
    groupMode: defaultMode("timed"),
    knockoutMode: defaultMode("timed"),
    stageModes: {},
    matchModes: {},
    withdrawals: {},
    tableRules: defaultTableRules(),
    draw: null,
    plan: null,
    notice: emptyNotice(),
    results: {},
    lots: {},
    createdAt: now,
    updatedAt: now
  };
}
