import { shuffle, type Rng } from "../draw";
import { computeTable } from "../table";
import type { MatchResult, SetScore } from "../types";
import { progressOf, statusOf } from "./status";
import { estimateStrength, normal, type Strength } from "./strength";
import type { Fixture, League } from "./types";
import { deductionsOf, leagueTable } from "./view";

/**
 * Wahrscheinlichkeit, in die Play-offs zu kommen. Die offenen Spiele werden
 * viele Male ausgewürfelt, danach entscheidet jedes Mal die echte Tabelle.
 */
export interface Chance {
  /** 0 bis 1 */
  value: number;
  /** Rechnerisch sicher, nicht nur sehr wahrscheinlich */
  isCertain: boolean;
}
export type Chances = ReadonlyMap<string, Chance>;

/** Genauigkeit etwa ein Prozentpunkt */
const RUNS = 4000;

/** Immer dieselben Zufallszahlen, damit gleiche Ergebnisse gleiche Werte geben */
function createRng(): Rng {
  let state = 20_270_102;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ob die Tabelle gerade eine Wahrscheinlichkeit zeigen kann */
export const hasChances = (l: League): boolean =>
  !!l.playoffs &&
  !l.playoffs.seeds &&
  (l.fixtures ?? []).some(f => statusOf(l, f).kind === "played");

function playSets(l: League, share: number, rng: Rng): SetScore[] {
  const { sets, setTarget, deciderTarget } = l.mode;
  const result: SetScore[] = [];
  const won = [0, 0];
  while (Math.max(...won) < sets) {
    const isHome = rng() < share;
    won[isHome ? 0 : 1]!++;
    const isLast = result.length === 2 * sets - 2;
    const target = isLast ? deciderTarget : setTarget;
    // Bälle entscheiden selten, deshalb genügt ein üblicher Rückstand
    const lost = Math.min(
      target - 2,
      Math.round(target * (0.55 + 0.45 * rng()))
    );
    const score = Math.max(0, lost);
    result.push(isHome ? [target, score] : [score, target]);
  }
  return result;
}

function playGoals(
  l: League,
  share: number,
  total: number,
  rng: Rng
): SetScore[] {
  let home = 0;
  if (total > 30) {
    // Bei vielen Treffern genügt die Normalverteilung, das geht viel schneller
    const spread = Math.sqrt(total * share * (1 - share));
    const drawn = Math.round(total * share + spread * normal(rng));
    home = Math.min(total, Math.max(0, drawn));
  } else for (let i = 0; i < total; i++) if (rng() < share) home++;
  const score: SetScore = [home, total - home];
  if (l.mode.draws || home * 2 !== total) return [score];
  return [score, rng() < share ? [1, 0] : [0, 1]];
}

function play(
  l: League,
  { home, away }: Fixture,
  share: number,
  strength: Strength,
  rng: Rng
): MatchResult {
  return {
    sets:
      l.mode.kind === "goals"
        ? playGoals(l, share, strength.drawTotal(rng), rng)
        : playSets(l, share, rng),
    teamIds: [home, away],
    enteredAt: null
  };
}

/**
 * Wer nach Punkten nicht mehr verdrängt werden oder aufholen kann. Im Zweifel
 * gilt es als offen, denn die Teams spielen auch noch gegeneinander.
 */
function certainOnes(l: League, size: number): Map<string, 0 | 1> {
  const { rows, out } = leagueTable(l);
  const certain = new Map<string, 0 | 1>();
  for (const id of out) certain.set(id, 0);
  if (l.tableRules.order[0] !== "points") return certain;
  const rules = l.tableRules;
  const values = [
    rules.winClear,
    rules.winNarrow,
    rules.lossNarrow,
    rules.lossClear,
    ...(l.mode.kind === "goals" ? [rules.setDraw] : [])
  ];
  const ranges = rows
    .filter(row => !out.has(row.teamId))
    .map(({ teamId, points }) => {
      const open = (l.fixtures ?? []).filter(
        f =>
          (f.home === teamId || f.away === teamId) &&
          statusOf(l, f).kind === "open"
      ).length;
      return {
        teamId,
        min: points + open * Math.min(...values),
        max: points + open * Math.max(...values)
      };
    });
  for (const { teamId, min, max } of ranges) {
    const others = ranges.filter(r => r.teamId !== teamId);
    if (others.filter(r => r.max >= min).length < size) certain.set(teamId, 1);
    else if (others.filter(r => r.min > max).length >= size)
      certain.set(teamId, 0);
  }
  return certain;
}

/**
 * Rechnet in kleinen Abschnitten. Nach jedem `yield` darf die Oberfläche
 * weiterarbeiten, das Ergebnis kommt am Ende.
 */
export function* computeChances(
  l: League,
  runs = RUNS
): Generator<void, Chances> {
  const size = l.playoffs?.size ?? 0;
  const rng = createRng();
  const strength = estimateStrength(l);
  const teamIds = l.teams.map(team => team.id);
  const fixtures = l.fixtures ?? [];
  const fixed = fixtures.flatMap(f => statusOf(l, f).result ?? []);
  const open = fixtures.filter(f => statusOf(l, f).kind === "open");
  const out = new Set(Object.keys(l.withdrawals));
  const deductions = deductionsOf(l);
  const counts = new Map(teamIds.map(id => [id, 0]));

  for (let run = 0; run < runs; run++) {
    const drawn = strength.draw(rng);
    const { rows } = computeTable(
      // Die Reihenfolge entscheidet, wo sonst das Los entscheiden müsste
      shuffle(teamIds, rng),
      [
        ...fixed,
        ...open.map(f => play(l, f, drawn.homeShare(f), strength, rng))
      ],
      l.mode,
      l.tableRules,
      l.lots,
      out,
      new Map(),
      deductions
    );
    for (const { teamId } of rows
      .filter(r => !out.has(r.teamId))
      .slice(0, size))
      counts.set(teamId, counts.get(teamId)! + 1);
    if (run % 10 === 9) yield;
  }

  const certain = certainOnes(l, size);
  const { played, total } = progressOf(l);
  return new Map(
    teamIds.map(id => {
      const value = certain.get(id) ?? counts.get(id)! / runs;
      const isSettled = played === total && (value === 0 || value === 1);
      return [id, { value, isCertain: certain.has(id) || isSettled }];
    })
  );
}
