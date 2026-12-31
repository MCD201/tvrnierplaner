import { tally, winnerSide } from "./result";
import type {
  Criterion,
  MatchResult,
  PlayMode,
  SetScore,
  TableRules
} from "./types";

export interface TableRow {
  teamId: string;
  /** Platz, bei Gleichstand teilen sich Teams denselben */
  rank: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  setsWon: number;
  setsLost: number;
  ballsWon: number;
  ballsLost: number;
}

export interface GroupTable {
  rows: TableRow[];
  /** Teams, die nach allen Kriterien gleich sind und noch gelost werden müssen */
  ties: string[][];
  /** Gleichstände, die ein Los entschieden hat, in geloster Reihenfolge */
  lotted: string[][];
}

type Stats = Omit<TableRow, "rank">;

export function lotKey(teamIds: readonly string[]): string {
  return [...teamIds].toSorted().join("|");
}

/** Tabellenpunkte beider Seiten für ein Gruppenspiel */
export function matchPoints(
  sets: readonly SetScore[],
  mode: PlayMode,
  rules: TableRules
): [number, number] {
  const { sets: won, draws } = tally(sets);
  if (mode.kind !== "bestOf") {
    const drawPoints = draws * rules.setDraw;
    return [
      won[0] * rules.setWin + drawPoints,
      won[1] * rules.setWin + drawPoints
    ];
  }
  const narrow = mode.sets > 1 && Math.min(...won) === mode.sets - 1;
  const win = narrow ? rules.winNarrow : rules.winClear;
  const loss = narrow ? rules.lossNarrow : rules.lossClear;
  return won[0] > won[1] ? [win, loss] : [loss, win];
}

function collect(
  teamIds: readonly string[],
  results: readonly MatchResult[],
  mode: PlayMode,
  rules: TableRules
): Map<string, Stats> {
  const stats = new Map<string, Stats>(
    teamIds.map(teamId => [
      teamId,
      {
        teamId,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        points: 0,
        setsWon: 0,
        setsLost: 0,
        ballsWon: 0,
        ballsLost: 0
      }
    ])
  );
  for (const result of results) {
    const { sets, balls } = tally(result.sets);
    const points = matchPoints(result.sets, mode, rules);
    const winner = winnerSide(result.sets);
    for (const side of [0, 1] as const) {
      const row = stats.get(result.teamIds[side]);
      if (!row) continue;
      const other = side === 0 ? 1 : 0;
      row.played++;
      row.points += points[side];
      row.setsWon += sets[side];
      row.setsLost += sets[other];
      row.ballsWon += balls[side];
      row.ballsLost += balls[other];
      if (winner === null) row.draws++;
      else if (winner === side) row.wins++;
      else row.losses++;
    }
  }
  return stats;
}

/** Ohne Gegenwert ist der Quotient unendlich, ganz ohne Spiel 0. */
function ratio(won: number, lost: number): number {
  if (lost === 0) return won === 0 ? 0 : Infinity;
  return won / lost;
}

const VALUE: Record<Exclude<Criterion, "headToHead">, (s: Stats) => number> = {
  // gerundet, damit z. B. 0,1 + 0,2 und 0,3 als gleich gelten
  points: s => Math.round(s.points * 1000) / 1000,
  wins: s => s.wins,
  setDiff: s => s.setsWon - s.setsLost,
  ballDiff: s => s.ballsWon - s.ballsLost,
  setRatio: s => ratio(s.setsWon, s.setsLost),
  ballRatio: s => ratio(s.ballsWon, s.ballsLost)
};

/** Teilt gleichauf liegende Teams nach einem Wert auf, bester zuerst */
function splitBy(
  teamIds: readonly string[],
  value: (teamId: string) => number
): string[][] {
  const buckets = new Map<number, string[]>();
  for (const teamId of teamIds) {
    const v = value(teamId);
    const bucket = buckets.get(v);
    if (bucket) bucket.push(teamId);
    else buckets.set(v, [teamId]);
  }
  return [...buckets.entries()]
    .toSorted(([a], [b]) => (a < b ? 1 : -1))
    .map(([, ids]) => ids);
}

export function computeTable(
  teamIds: readonly string[],
  results: readonly MatchResult[],
  mode: PlayMode,
  rules: TableRules,
  lots: Record<string, string[]>,
  /** Ausgefallene Teams stehen immer am Ende */
  out: ReadonlySet<string> = new Set()
): GroupTable {
  const stats = collect(teamIds, results, mode, rules);
  const read =
    (from: Map<string, Stats>, c: keyof typeof VALUE) => (id: string) =>
      VALUE[c](from.get(id)!);

  /** Direkter Vergleich: Tabelle nur aus den Spielen der Gleichplatzierten */
  const headToHead = (tied: string[]): string[][] => {
    const among = results.filter(r => r.teamIds.every(id => tied.includes(id)));
    if (among.length === 0) return [tied];
    const mini = collect(tied, among, mode, rules);
    let parts = [tied];
    for (const c of ["points", "setDiff", "ballDiff"] as const) {
      parts = parts.flatMap(part => splitBy(part, read(mini, c)));
    }
    return parts;
  };

  const active = teamIds.filter(id => !out.has(id));
  let parts: string[][] = active.length > 0 ? [active] : [];
  for (const criterion of rules.order) {
    parts = parts.flatMap(part => {
      if (part.length === 1) return [part];
      return criterion === "headToHead"
        ? headToHead(part)
        : splitBy(part, read(stats, criterion));
    });
  }

  const ties: string[][] = [];
  const lotted: string[][] = [];
  const rows: TableRow[] = [];
  for (const part of parts) {
    const lot = part.length > 1 ? lots[lotKey(part)] : part;
    if (!lot) ties.push(part);
    else if (part.length > 1) lotted.push(lot);
    const first = rows.length + 1;
    (lot ?? part).forEach((teamId, i) => {
      rows.push({ ...stats.get(teamId)!, rank: lot ? first + i : first });
    });
  }
  for (const teamId of teamIds)
    if (out.has(teamId))
      rows.push({ ...stats.get(teamId)!, rank: rows.length + 1 });
  return { rows, ties, lotted };
}
