import {
  SCHEMA_VERSION,
  type PlayMode,
  type PlayModeKind,
  type TableRules,
  type Tournament
} from "./types";

/** Vorlage Volleyball, siehe docs/konzept.md Abschnitt 4 */
const MODES: Record<PlayModeKind, PlayMode> = {
  timed: {
    kind: "timed",
    sets: 2,
    setTarget: 25,
    deciderTarget: 15,
    minutes: 30
  },
  fixed: {
    kind: "fixed",
    sets: 2,
    setTarget: 25,
    deciderTarget: 15,
    minutes: 45
  },
  bestOf: {
    kind: "bestOf",
    sets: 2,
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
    tableRules: defaultTableRules(),
    draw: null,
    results: {},
    lots: {},
    createdAt: now,
    updatedAt: now
  };
}
