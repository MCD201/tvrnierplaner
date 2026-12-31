import {
  SCHEMA_VERSION,
  type Criterion,
  type Format,
  type FormatKind,
  type Notice,
  type PlanningRules,
  type PlayMode,
  type PlayModeKind,
  type Sport,
  type TableRules,
  type Tournament,
  type TournamentDay
} from "./types";

/**
 * Vorlagen je Sportart, siehe docs/konzept.md Abschnitt 4. Eine Sportart ist
 * nur ein Satz Startwerte, jeder davon ist im Turnier änderbar.
 */
interface SportPreset {
  /** Mögliche Spielweisen, die erste ist voreingestellt */
  modes: Partial<Record<PlayModeKind, PlayMode>>;
  rules: TableRules;
}

/** Sätze auf Zeit, feste Sätze und Gewinnsätze mit den üblichen Satzlängen */
function setModes(
  setTarget: number,
  deciderTarget: number,
  minutes: Record<Exclude<PlayModeKind, "goals">, number>,
  setsToWin = 2
): Record<Exclude<PlayModeKind, "goals">, PlayMode> {
  const shared = { setMinutes: 12, setTarget, deciderTarget, draws: true };
  return {
    timed: { kind: "timed", sets: 2, ...shared, minutes: minutes.timed },
    fixed: { kind: "fixed", sets: 2, ...shared, minutes: minutes.fixed },
    bestOf: {
      kind: "bestOf",
      sets: setsToWin,
      ...shared,
      minutes: minutes.bestOf
    }
  };
}

const goals = (
  periods: number,
  setMinutes: number,
  minutes: number,
  /** Tore bei kampflosem Sieg */
  setTarget: number,
  draws = true
): Pick<SportPreset, "modes"> => ({
  modes: {
    goals: {
      kind: "goals",
      sets: periods,
      setMinutes,
      setTarget,
      deciderTarget: 1,
      minutes,
      draws
    }
  }
});

const SET_ORDER: Criterion[] = [
  "points",
  "wins",
  "setDiff",
  "ballDiff",
  "headToHead"
];
const setRules = (
  winClear: number,
  winNarrow: number,
  lossNarrow: number
): TableRules => ({
  setWin: 1,
  setDraw: 0.5,
  winClear,
  winNarrow,
  lossNarrow,
  lossClear: 0,
  order: SET_ORDER
});
const goalRules = (
  win: number,
  draw: number,
  order: Criterion[]
): TableRules => ({
  setWin: 1,
  setDraw: draw,
  winClear: win,
  winNarrow: win,
  lossNarrow: 0,
  lossClear: 0,
  order
});

const volley = setModes(25, 15, { timed: 30, fixed: 45, bestOf: 60 });
const beach = setModes(21, 15, { timed: 30, fixed: 40, bestOf: 45 });
const badminton = setModes(15, 15, { timed: 30, fixed: 25, bestOf: 30 });
const tableTennis = setModes(11, 11, { timed: 30, fixed: 20, bestOf: 30 }, 3);
const DIFF_FIRST: Criterion[] = [
  "points",
  "ballDiff",
  "ballsWon",
  "headToHead"
];
const DIRECT_FIRST: Criterion[] = [
  "points",
  "headToHead",
  "ballDiff",
  "ballsWon"
];

const PRESETS: Record<Sport, SportPreset> = {
  volleyball: { modes: volley, rules: setRules(3, 2, 1) },
  beachVolleyball: {
    modes: { bestOf: beach.bestOf, fixed: beach.fixed, timed: beach.timed },
    rules: setRules(2, 2, 0)
  },
  football: { ...goals(1, 12, 15, 2), rules: goalRules(3, 1, DIFF_FIRST) },
  handball: { ...goals(2, 10, 25, 1), rules: goalRules(2, 1, DIRECT_FIRST) },
  basketball: {
    ...goals(2, 10, 30, 20, false),
    rules: goalRules(2, 1, DIRECT_FIRST)
  },
  badminton: {
    modes: {
      bestOf: badminton.bestOf,
      fixed: badminton.fixed,
      timed: badminton.timed
    },
    rules: setRules(1, 1, 0)
  },
  tableTennis: {
    modes: {
      bestOf: tableTennis.bestOf,
      fixed: tableTennis.fixed,
      timed: tableTennis.timed
    },
    rules: setRules(1, 1, 0)
  },
  otherGoals: { ...goals(1, 15, 20, 1), rules: goalRules(3, 1, DIFF_FIRST) },
  otherSets: {
    modes: { bestOf: volley.bestOf, fixed: volley.fixed, timed: volley.timed },
    rules: setRules(3, 2, 1)
  }
};

/** Spielweisen in fester Reihenfolge, damit die Auswahl überall gleich aussieht */
export function modeKinds(sport: Sport): PlayModeKind[] {
  const { modes } = PRESETS[sport];
  return (["timed", "fixed", "bestOf", "goals"] as const).filter(
    kind => modes[kind]
  );
}

/** Ohne Angabe die übliche Spielweise der Sportart */
export function defaultMode(sport: Sport, kind?: PlayModeKind): PlayMode {
  const { modes } = PRESETS[sport];
  const mode = (kind && modes[kind]) ?? Object.values(modes)[0]!;
  return { ...mode };
}

/**
 * Im Schweizer System zählt nach den Punkten, wie stark die Gegner waren. Der
 * direkte Vergleich hilft dort nicht, weil nicht alle gegeneinander spielen.
 */
export function defaultTableRules(
  sport: Sport,
  kind: FormatKind = "groupsKnockout"
): TableRules {
  const { rules } = PRESETS[sport];
  const order =
    kind === "swiss"
      ? rules.order
          .filter(c => c !== "headToHead")
          .flatMap((c): Criterion[] =>
            c === "points" ? [c, "opponentPoints"] : [c]
          )
      : [...rules.order];
  return { ...rules, order };
}

/** Wechselt die Sportart und setzt Spielweise und Tabellenregeln zurück */
export function applySport(t: Tournament, sport: Sport): void {
  t.sport = sport;
  t.groupMode = defaultMode(sport);
  t.knockoutMode = defaultMode(sport);
  t.stageModes = {};
  t.tableRules = defaultTableRules(sport, t.format.kind);
}

/** Ändert die Turnierform und hält Einstellungen zusammen, die daran hängen */
export function applyFormat(t: Tournament, change: Partial<Format>): void {
  const before = t.format.kind;
  Object.assign(t.format, change);
  const { kind } = t.format;
  if (kind !== before && (kind === "swiss" || before === "swiss"))
    t.tableRules.order = defaultTableRules(t.sport, kind).order;
  // Die Trostrunde gibt es nur, wenn die Verlierer der ersten Runde feststehen
  if (kind !== "knockout" && t.format.placement === "consolation")
    t.format.placement = "third";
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
  now: string,
  sport: Sport = "volleyball"
): Tournament {
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    name,
    sport,
    courts: 3,
    days: [defaultDay()],
    planning: defaultPlanning(),
    teams: [],
    format: {
      kind: "groupsKnockout",
      legs: 1,
      groupCount: 4,
      qualifiers: 2,
      wildcards: 0,
      rounds: 5,
      placement: "all"
    },
    groupMode: defaultMode(sport),
    knockoutMode: defaultMode(sport),
    stageModes: {},
    matchModes: {},
    withdrawals: {},
    tableRules: defaultTableRules(sport),
    draw: null,
    pairings: {},
    plan: null,
    notice: emptyNotice(),
    results: {},
    lots: {},
    createdAt: now,
    updatedAt: now
  };
}
