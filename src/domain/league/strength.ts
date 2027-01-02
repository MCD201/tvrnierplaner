import { tally } from "../result";
import type { Rng } from "../draw";
import type { Sport } from "../types";
import { statusOf } from "./status";
import type { Fixture, League } from "./types";

/**
 * Schätzt aus den Ergebnissen, wie stark die Teams sind.
 *
 * Gezählt werden Tore, bei Satzsportarten Sätze. Jeder Treffer fällt mit
 * Wahrscheinlichkeit 1 / (1 + e^-(Heimteam - Auswärtsteam + Heimvorteil)) für
 * das Heimteam (Bradley-Terry-Modell). Dadurch zählt ein hoher Sieg mehr als
 * ein knapper, und die Stärke der Gegner geht von selbst ein.
 *
 * Vor dem ersten Spiel gelten alle als gleich stark, mit bekannter
 * Unsicherheit. Jedes Ergebnis verschiebt die Schätzung und macht sie sicherer.
 */
export interface Strength {
  /**
   * Chance gegen ein mittelstarkes Team auf neutralem Platz, 0 bis 1. Ein
   * Unentschieden zählt halb.
   */
  rating: (teamId: string) => number;
  /** Zieht eine mögliche Stärke je Team, passend zur Unsicherheit */
  draw(rng: Rng): {
    /** Anteil der Treffer, die das Heimteam erzielt */
    homeShare(fixture: Fixture): number;
  };
  /** Zieht, wie viele Tore ein Spiel insgesamt hat */
  drawTotal(rng: Rng): number;
}

/** Übliche Tore oder Einzelspiele je Spiel, bis es genug Ergebnisse gibt */
const USUAL_TOTAL: Partial<Record<Sport, number>> = {
  football: 3,
  handball: 55,
  basketball: 150,
  badminton: 8,
  tableTennis: 14
};
/** So viele Spiele wiegt die Erfahrung mit der Sportart */
const PRIOR_GAMES = 5;

/** Wie weit Teams einer Liga auseinanderliegen, im Verhältnis zum Zufall im Spiel */
const SPREAD: Partial<Record<Sport, number>> = {
  football: 0.6,
  volleyball: 1.4,
  beachVolleyball: 1.4
};
/** Der Heimvorteil ist kleiner als die Unterschiede zwischen den Teams */
const HOME_SPREAD = 0.5;

/** Standardnormalverteilte Zufallszahl */
export const normal = (rng: Rng) =>
  Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

const logistic = (x: number) => 1 / (1 + Math.exp(-x));

/** Zerlegt eine symmetrische Matrix in L mal L transponiert (Cholesky) */
function decompose(matrix: readonly number[][]): number[][] {
  const lower = matrix.map(row => row.map(() => 0));
  for (let i = 0; i < matrix.length; i++)
    for (let j = 0; j <= i; j++) {
      let sum = matrix[i]![j]!;
      for (let k = 0; k < j; k++) sum -= lower[i]![k]! * lower[j]![k]!;
      lower[i]![j] = i === j ? Math.sqrt(sum) : sum / lower[j]![j]!;
    }
  return lower;
}

/** Löst L x = b */
function forward(lower: number[][], b: readonly number[]): number[] {
  const x: number[] = [];
  for (let i = 0; i < b.length; i++) {
    let sum = b[i]!;
    for (let k = 0; k < i; k++) sum -= lower[i]![k]! * x[k]!;
    x.push(sum / lower[i]![i]!);
  }
  return x;
}

/** Löst L transponiert x = b */
function backward(lower: number[][], b: readonly number[]): number[] {
  const x = [...b];
  for (let i = b.length - 1; i >= 0; i--) {
    for (let k = i + 1; k < b.length; k++) x[i]! -= lower[k]![i]! * x[k]!;
    x[i]! /= lower[i]![i]!;
  }
  return x;
}

export function estimateStrength(l: League): Strength {
  const isGoals = l.mode.kind === "goals";
  const index = new Map(l.teams.map((team, i) => [team.id, i]));
  /** Letzte Stelle: der Heimvorteil */
  const size = l.teams.length + 1;
  // Kampflose Spiele sagen nichts über die Stärke
  const games = (l.fixtures ?? []).flatMap(f => {
    const status = statusOf(l, f);
    if (status.kind !== "played") return [];
    const { sets } = status.result;
    const [home, away] = isGoals ? sets[0]! : tally(sets).sets;
    return [
      {
        home: index.get(f.home)!,
        away: index.get(f.away)!,
        won: home,
        total: home + away
      }
    ];
  });

  const totals = games.map(game => game.total);
  const usual = isGoals
    ? (USUAL_TOTAL[l.sport] ?? (totals.length > 0 ? average(totals) : 10))
    : l.mode.sets * 1.3;
  const typical =
    (usual * PRIOR_GAMES + totals.reduce((a, b) => a + b, 0)) /
    (PRIOR_GAMES + totals.length);
  const spread = (SPREAD[l.sport] ?? 1) / Math.sqrt(Math.max(1, typical));
  const precision = Array.from({ length: size }, (_, i) =>
    i === size - 1 ? 1 / (spread * HOME_SPREAD) ** 2 : 1 / spread ** 2
  );

  // Newton-Verfahren: Wert mit der höchsten Wahrscheinlichkeit, und wie
  // schnell sie ringsum abfällt
  let value = precision.map(() => 0);
  let lower: number[][] = [];
  for (let step = 0; step < 25; step++) {
    const slope = value.map((x, i) => -x * precision[i]!);
    const curve = precision.map((p, i) =>
      precision.map((_, j) => (i === j ? p : 0))
    );
    for (const { home, away, won, total } of games) {
      const share = logistic(value[home]! - value[away]! + value[size - 1]!);
      const weight = total * share * (1 - share);
      const parts = [
        [home, 1],
        [away, -1],
        [size - 1, 1]
      ] as const;
      for (const [i, a] of parts) {
        slope[i]! += a * (won - total * share);
        for (const [j, b] of parts) curve[i]![j]! += a * b * weight;
      }
    }
    lower = decompose(curve);
    const change = backward(lower, forward(lower, slope));
    // Kleine Schritte, damit das Verfahren auch bei Kantersiegen ankommt
    const scale = Math.min(1, 1 / Math.max(...change.map(Math.abs), 1e-12));
    value = value.map((x, i) => x + change[i]! * scale);
    if (Math.max(...change.map(Math.abs)) < 1e-8) break;
  }

  const active = l.teams.filter(team => !l.withdrawals[team.id]);
  const middle = average(active.map(team => value[index.get(team.id)!]!));
  /** Auf n Gewinnsätze gespielt ist dasselbe wie die Mehrheit aus 2n - 1 */
  const parts =
    l.mode.kind === "bestOf"
      ? 2 * l.mode.sets - 1
      : isGoals
        ? Math.max(1, Math.round(typical))
        : l.mode.sets;

  return {
    rating: teamId =>
      majority(parts, logistic(value[index.get(teamId)!]! - middle)),
    draw(rng) {
      const noise = backward(
        lower,
        value.map(() => normal(rng))
      );
      const drawn = value.map((x, i) => x + noise[i]!);
      return {
        homeShare: f =>
          logistic(
            drawn[index.get(f.home)!]! -
              drawn[index.get(f.away)!]! +
              drawn[size - 1]!
          )
      };
    },
    drawTotal(rng) {
      if (rng() * (totals.length + PRIOR_GAMES) < totals.length)
        return totals[Math.floor(rng() * totals.length)]!;
      // Mannschaftskämpfe haben eine feste Zahl an Einzelspielen
      if (l.sport === "badminton" || l.sport === "tableTennis") return usual;
      return Math.max(0, Math.round(usual + Math.sqrt(usual) * normal(rng)));
    }
  };
}

/** Wahrscheinlichkeit, mehr als die Hälfte zu gewinnen, genau die Hälfte zählt halb */
function majority(parts: number, share: number): number {
  let sum = 0;
  let logCount = 0;
  for (let won = 0; won <= parts; won++) {
    if (won > 0) logCount += Math.log((parts - won + 1) / won);
    const chance = Math.exp(
      logCount + won * Math.log(share) + (parts - won) * Math.log(1 - share)
    );
    sum += chance * (won * 2 > parts ? 1 : won * 2 === parts ? 0.5 : 0);
  }
  return sum;
}

const average = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
