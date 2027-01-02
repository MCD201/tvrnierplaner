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
  /** Punkte aller bisherigen Gegner */
  opponentPoints: number;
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
  if (mode.kind === "goals") {
    if (won[0] === won[1]) return [rules.setDraw, rules.setDraw];
    const [win, loss] =
      sets.length > 1
        ? [rules.winNarrow, rules.lossNarrow]
        : [rules.winClear, rules.lossClear];
    return won[0] > won[1] ? [win, loss] : [loss, win];
  }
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

function byePoints(mode: PlayMode, rules: TableRules): number {
  return mode.kind === "timed" || mode.kind === "fixed"
    ? mode.sets * rules.setWin
    : rules.winClear;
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
        ballsLost: 0,
        opponentPoints: 0
      }
    ])
  );
  for (const result of results) {
    const { sets } = tally(result.sets);
    // Elfmeterschießen und Ähnliches zählen nicht zur Tordifferenz
    const { balls } = tally(
      mode.kind === "goals" ? result.sets.slice(0, 1) : result.sets
    );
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

type StatCriterion = Exclude<Criterion, "headToHead">;
const VALUE: Record<StatCriterion, (s: Stats) => number> = {
  // gerundet, damit z. B. 0,1 + 0,2 und 0,3 als gleich gelten
  points: s => Math.round(s.points * 1000) / 1000,
  wins: s => s.wins,
  setDiff: s => s.setsWon - s.setsLost,
  ballDiff: s => s.ballsWon - s.ballsLost,
  setRatio: s => ratio(s.setsWon, s.setsLost),
  ballRatio: s => ratio(s.ballsWon, s.ballsLost),
  ballsWon: s => s.ballsWon,
  opponentPoints: s => Math.round(s.opponentPoints * 1000) / 1000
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
  out: ReadonlySet<string> = new Set(),
  /** Freilose im Schweizer System, sie zählen wie ein klarer Sieg */
  byes: ReadonlyMap<string, number> = new Map(),
  /** Abzüge in Tabellenpunkten */
  deductions: ReadonlyMap<string, number> = new Map()
): GroupTable {
  const stats = collect(teamIds, results, mode, rules);
  for (const [teamId, count] of byes) {
    const row = stats.get(teamId);
    if (!row) continue;
    row.played += count;
    row.wins += count;
    row.points += count * byePoints(mode, rules);
  }
  for (const [teamId, points] of deductions) {
    const row = stats.get(teamId);
    if (row) row.points -= points;
  }
  for (const { teamIds: pair } of results)
    for (const side of [0, 1] as const) {
      const row = stats.get(pair[side]);
      const opponent = stats.get(pair[side === 0 ? 1 : 0]);
      if (row && opponent) row.opponentPoints += opponent.points;
    }
  // Wer ein Freilos hatte, soll dadurch keinen schwachen Gegner haben
  for (const [teamId, count] of byes) {
    const row = stats.get(teamId);
    if (row) row.opponentPoints += count * row.points;
  }
  const read =
    (from: Map<string, Stats>, c: keyof typeof VALUE) => (id: string) =>
      VALUE[c](from.get(id)!);

  /** Direkter Vergleich: Tabelle nur aus den Spielen der Gleichplatzierten */
  const headToHead = (tied: string[]): string[][] => {
    const among = results.filter(r => r.teamIds.every(id => tied.includes(id)));
    if (among.length === 0) return [tied];
    const mini = collect(tied, among, mode, rules);
    let parts = [tied];
    const order =
      mode.kind === "goals"
        ? (["points", "ballDiff", "ballsWon"] as const)
        : (["points", "setDiff", "ballDiff"] as const);
    for (const c of order) {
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

/**
 * Vergleicht Teams aus verschiedenen Gruppen, etwa alle Gruppendritten. Weil
 * die Gruppen verschieden groß sein können, zählen Durchschnitte je Spiel.
 * Gelost wird nur, wenn der Gleichstand über das Weiterkommen entscheidet.
 */
export function compareAcross(
  rows: readonly TableRow[],
  rules: TableRules,
  lots: Record<string, string[]>,
  /** So viele kommen weiter */
  places: number,
  out: ReadonlySet<string>
): GroupTable {
  const byId = new Map(rows.map(row => [row.teamId, row]));
  const value = (c: StatCriterion) => (id: string) => {
    const row = byId.get(id)!;
    if (c === "setRatio" || c === "ballRatio") return VALUE[c](row);
    return row.played === 0
      ? 0
      : Math.round((VALUE[c](row) / row.played) * 1e6) / 1e6;
  };
  const active = rows.flatMap(r => (out.has(r.teamId) ? [] : r.teamId));
  let parts: string[][] = active.length > 0 ? [active] : [];
  for (const criterion of rules.order)
    if (criterion !== "headToHead" && criterion !== "opponentPoints")
      parts = parts.flatMap(part => splitBy(part, value(criterion)));

  const result: GroupTable = { rows: [], ties: [], lotted: [] };
  for (const part of parts) {
    const first = result.rows.length + 1;
    const matters =
      part.length > 1 && first <= places && first + part.length - 1 > places;
    const lot = matters ? lots[lotKey(part)] : undefined;
    if (lot) result.lotted.push(lot);
    else if (matters) result.ties.push(part);
    (lot ?? part).forEach((teamId, i) =>
      result.rows.push({ ...byId.get(teamId)!, rank: lot ? first + i : first })
    );
  }
  for (const row of rows)
    if (out.has(row.teamId))
      result.rows.push({ ...row, rank: result.rows.length + 1 });
  return result;
}
