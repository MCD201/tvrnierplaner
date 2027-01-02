import type { MatchResult, PlayMode, SetScore } from "./types";

/** Fehler verhindern das Speichern, Hinweise nicht. */
export type ResultError =
  | "incomplete"
  | "invalidNumber"
  | "tooManySets"
  | "setTied"
  | "needsDecider"
  | "deciderTied"
  | "noWinnerYet"
  | "playedOn";
export type ResultHint = "unusualScore";

export interface ResultCheck {
  errors: ResultError[];
  hints: ResultHint[];
}

export interface Tally {
  sets: [number, number];
  balls: [number, number];
  draws: number;
}

export function tally(sets: readonly SetScore[]): Tally {
  const result: Tally = { sets: [0, 0], balls: [0, 0], draws: 0 };
  for (const [a, b] of sets) {
    result.balls[0] += a;
    result.balls[1] += b;
    if (a > b) result.sets[0]++;
    else if (b > a) result.sets[1]++;
    else result.draws++;
  }
  return result;
}

/** Index des Siegers nach Sätzen, null bei Gleichstand */
export function winnerSide(sets: readonly SetScore[]): 0 | 1 | null {
  const [a, b] = tally(sets).sets;
  return a === b ? null : a > b ? 0 : 1;
}

/** Sätze ohne Entscheidung. Ein Torergebnis zählt als einer. */
export const regularSets = (mode: PlayMode): number =>
  mode.kind === "goals" ? 1 : mode.sets;

/** Spielstand beider Seiten: gewonnene Sätze, oder Tore mit "(4)" für die Entscheidung */
export function sideScores(
  sets: readonly SetScore[],
  mode: PlayMode
): [string, string] {
  if (mode.kind !== "goals") {
    const [a, b] = tally(sets).sets;
    return [String(a), String(b)];
  }
  const [score, decider] = sets;
  return [0, 1].map(side =>
    [score?.[side] ?? "", ...(decider ? [`(${decider[side]})`] : [])].join(" ")
  ) as [string, string];
}

/** Wie viele Sätze höchstens eingetragen werden können */
export function maxSets(mode: PlayMode, mustDecide: boolean): number {
  if (mode.kind === "bestOf") return mode.sets * 2 - 1;
  return regularSets(mode) + (mustDecide ? 1 : 0);
}

function isRegularScore([a, b]: SetScore, target: number): boolean {
  const high = Math.max(a, b);
  const low = Math.min(a, b);
  return high === target ? high - low >= 2 : high > target && high - low === 2;
}

/**
 * Prüft ein Ergebnis.
 *
 * mustDecide gilt in der K.-o.-Runde und in Sportarten ohne Unentschieden:
 * Steht es nach der regulären Spielzeit gleich, folgt eine Entscheidung. Bei
 * Sätzen auf Zeit genügt dafür auch ein einzelner Ball, also 1:0.
 */
export function checkResult(
  sets: readonly SetScore[],
  mode: PlayMode,
  mustDecide: boolean
): ResultCheck {
  const errors = new Set<ResultError>();
  const hints = new Set<ResultHint>();
  const limit = maxSets(mode, mustDecide);

  if (sets.some(set => set.some(n => !Number.isInteger(n) || n < 0))) {
    return { errors: ["invalidNumber"], hints: [] };
  }
  if (sets.length > limit) errors.add("tooManySets");

  if (mode.kind === "bestOf") {
    let score: [number, number] = [0, 0];
    sets.forEach((set, i) => {
      if (Math.max(...score) >= mode.sets) errors.add("playedOn");
      if (set[0] === set[1]) errors.add("setTied");
      const target =
        i === limit - 1 && limit > 1 ? mode.deciderTarget : mode.setTarget;
      if (set[0] !== set[1] && !isRegularScore(set, target))
        hints.add("unusualScore");
      score = tally(sets.slice(0, i + 1)).sets;
    });
    if (sets.length === 0) errors.add("incomplete");
    else if (Math.max(...score) < mode.sets) errors.add("noWinnerYet");
    return { errors: [...errors], hints: [...hints] };
  }

  const count = regularSets(mode);
  const regular = sets.slice(0, count);
  const decider = sets[count];
  if (regular.length < count) errors.add("incomplete");
  if (mode.kind === "fixed") {
    for (const set of regular) {
      if (set[0] === set[1]) errors.add("setTied");
      else if (!isRegularScore(set, mode.setTarget)) hints.add("unusualScore");
    }
  }
  if (mustDecide && regular.length === count) {
    const tied = winnerSide(regular) === null;
    if (tied && !decider) errors.add("needsDecider");
    if (!tied && decider) errors.add("playedOn");
    if (tied && decider) {
      if (decider[0] === decider[1]) errors.add("deciderTied");
      else if (
        mode.kind === "fixed" &&
        !isRegularScore(decider, mode.deciderTarget)
      )
        hints.add("unusualScore");
    }
  }
  return { errors: [...errors], hints: [...hints] };
}

/** Für die Tabelle: Alle Sätze gehen zu null verloren */
export function walkoverResult(
  mode: PlayMode,
  teamIds: [string, string],
  winner: 0 | 1
): MatchResult {
  const set: [number, number] =
    winner === 0 ? [mode.setTarget, 0] : [0, mode.setTarget];
  return {
    sets: Array.from({ length: regularSets(mode) }, () => set),
    teamIds,
    enteredAt: null
  };
}
