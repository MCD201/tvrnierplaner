import { tally, winnerSide } from "../result";
import type { MatchResult } from "../types";
import { statusOf } from "./status";
import { estimateStrength } from "./strength";
import type { Fixture, League } from "./types";
import { byDate, leagueTable } from "./view";

/**
 * Statistiken zur Hauptrunde. Kampflose Spiele zählen dort, wo es wie in der
 * Tabelle um Siege und Punkte geht, aber nicht bei allem, was Tore, Bälle oder
 * die Höhe eines Ergebnisses auswertet.
 */
export const STAT_SECTIONS = [
  "form",
  "sides",
  "attack",
  "strength",
  "course",
  "cross",
  "records",
  "spread"
] as const;
export type StatSection = (typeof STAT_SECTIONS)[number];

export type Outcome = "win" | "draw" | "loss";

interface Game {
  fixture: Fixture;
  result: MatchResult;
}

const counted = (l: League): Game[] =>
  byDate(l, l.fixtures ?? []).flatMap(fixture => {
    const { result } = statusOf(l, fixture);
    return result ? [{ fixture, result }] : [];
  });

/** Nur wirklich gespielte Spiele */
const played = (l: League): Game[] =>
  counted(l).filter(({ fixture }) => statusOf(l, fixture).kind === "played");

export const hasStats = (l: League): boolean => played(l).length > 0;

/** Tore ohne Entscheidung, sonst die Bälle aller Sätze */
const ballsOf = (l: League, { sets }: MatchResult) =>
  tally(l.mode.kind === "goals" ? sets.slice(0, 1) : sets).balls;

/** Teams in der Reihenfolge der Tabelle */
const order = (l: League): string[] => leagueTable(l).rows.map(r => r.teamId);

// Form und Serien

export interface FormRow {
  teamId: string;
  /** Höchstens fünf, das jüngste zuletzt */
  last: { fixture: Fixture; outcome: Outcome }[];
  current: { outcome: Outcome; length: number } | null;
  longestWin: number;
}

export function formStats(l: League): FormRow[] {
  const games = counted(l);
  return order(l).map(teamId => {
    const own = games
      .filter(g => g.result.teamIds.includes(teamId))
      .map(({ fixture, result }) => {
        const winner = winnerSide(result.sets);
        const outcome: Outcome =
          winner === null
            ? "draw"
            : result.teamIds[winner] === teamId
              ? "win"
              : "loss";
        return { fixture, outcome };
      });
    let run = 0;
    let longestWin = 0;
    for (const { outcome } of own) {
      run = outcome === "win" ? run + 1 : 0;
      longestWin = Math.max(longestWin, run);
    }
    const latest = own.at(-1)?.outcome;
    const before = own.findLastIndex(g => g.outcome !== latest);
    return {
      teamId,
      last: own.slice(-5),
      current: latest
        ? { outcome: latest, length: own.length - 1 - before }
        : null,
      longestWin
    };
  });
}

// Heim und auswärts

export interface SideStat {
  games: number;
  /** null ohne Spiel */
  winRate: number | null;
  points: number | null;
}

export function sideStats(
  l: League
): { teamId: string; home: SideStat; away: SideStat }[] {
  const of = (side: "home" | "away") =>
    new Map(
      leagueTable(l, { side }).rows.map(row => [
        row.teamId,
        {
          games: row.played,
          winRate: row.played ? row.wins / row.played : null,
          points: row.played ? row.points / row.played : null
        }
      ])
    );
  const home = of("home");
  const away = of("away");
  return order(l).map(teamId => ({
    teamId,
    home: home.get(teamId)!,
    away: away.get(teamId)!
  }));
}

// Angriff und Abwehr

export interface AttackRow {
  teamId: string;
  /** Je Spiel, bei Satzsportarten je Satz. null ohne Spiel */
  scored: number | null;
  conceded: number | null;
  scoredRank: number | null;
  concededRank: number | null;
}

export function attackStats(l: League): AttackRow[] {
  const games = played(l);
  const rows = order(l).map(teamId => {
    let scored = 0;
    let conceded = 0;
    let count = 0;
    for (const { result } of games) {
      const side = result.teamIds.indexOf(teamId);
      if (side < 0) continue;
      const balls = ballsOf(l, result);
      scored += balls[side]!;
      conceded += balls[1 - side]!;
      count += l.mode.kind === "goals" ? 1 : result.sets.length;
    }
    return {
      teamId,
      scored: count ? scored / count : null,
      conceded: count ? conceded / count : null
    };
  });
  const rank = (
    value: number | null,
    values: (number | null)[],
    isBetter: (a: number, b: number) => boolean
  ) =>
    value === null
      ? null
      : 1 + values.filter(v => v !== null && isBetter(v, value)).length;
  return rows.map(row => ({
    ...row,
    scoredRank: rank(
      row.scored,
      rows.map(r => r.scored),
      (a, b) => a > b
    ),
    concededRank: rank(
      row.conceded,
      rows.map(r => r.conceded),
      (a, b) => a < b
    )
  }));
}

// Stärke und Restprogramm

export interface StrengthRow {
  teamId: string;
  rating: number;
  openHome: number;
  openAway: number;
  /** Mittlere Stärke der restlichen Gegner, null ohne offenes Spiel */
  opponents: number | null;
}

export function strengthStats(l: League): StrengthRow[] {
  const strength = estimateStrength(l);
  const open = (l.fixtures ?? []).filter(f => statusOf(l, f).kind === "open");
  return order(l)
    .filter(teamId => !l.withdrawals[teamId])
    .map(teamId => {
      const home = open.filter(f => f.home === teamId);
      const away = open.filter(f => f.away === teamId);
      const ratings = [...home.map(f => f.away), ...away.map(f => f.home)].map(
        strength.rating
      );
      return {
        teamId,
        rating: strength.rating(teamId),
        openHome: home.length,
        openAway: away.length,
        opponents: ratings.length
          ? ratings.reduce((a, b) => a + b, 0) / ratings.length
          : null
      };
    });
}

// Verlauf der Plätze

export interface Course {
  rounds: number[];
  teams: {
    teamId: string;
    /** Platz nach jedem Spieltag, gleich gute Teams teilen sich einen */
    ranks: number[];
    /** Zeile in der Tabelle, für die Zeichnung ohne Überlagerung */
    lines: number[];
  }[];
}

export function courseStats(l: League): Course {
  const last = Math.max(
    0,
    ...(l.fixtures ?? [])
      .filter(f => l.forfeits[f.id] || statusOf(l, f).kind === "played")
      .map(f => f.round)
  );
  const rounds = Array.from({ length: last }, (_, i) => i + 1);
  const tables = rounds.map(
    // Zuletzt steht dort dasselbe wie in der aktuellen Tabelle, auch nach Los
    until => leagueTable(l, until === last ? {} : { until }).rows
  );
  return {
    rounds,
    teams: order(l).map(teamId => {
      const lines = tables.map(rows =>
        rows.findIndex(row => row.teamId === teamId)
      );
      return {
        teamId,
        lines: lines.map(line => line + 1),
        ranks: lines.map((line, i) => tables[i]![line]!.rank)
      };
    })
  };
}

// Kreuztabelle

/** Spiele nach Heimteam und Gastteam, Teams in der Reihenfolge der Tabelle */
export function crossStats(l: League): {
  teamIds: string[];
  fixtureOf: (home: string, away: string) => Fixture | undefined;
} {
  const byTeams = new Map(
    (l.fixtures ?? []).map(f => [`${f.home}|${f.away}`, f])
  );
  return {
    teamIds: order(l),
    fixtureOf: (home, away) => byTeams.get(`${home}|${away}`)
  };
}

// Rekorde

export const RECORD_KINDS = ["highest", "closest", "most"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export interface RecordStat {
  kind: RecordKind;
  /** Alle gleich guten Spiele, das früheste zuerst */
  fixtures: Fixture[];
  /** Tore oder Bälle beider Teams zusammen */
  total: number;
}

export function recordStats(l: League): RecordStat[] {
  const games = played(l).map(({ fixture, result }) => {
    const balls = ballsOf(l, result);
    const { sets } = tally(result.sets);
    const diff = Math.abs(balls[0] - balls[1]);
    const total = balls[0] + balls[1];
    return {
      fixture,
      isDecided: winnerSide(result.sets) !== null,
      total,
      // Zuerst zählen die Sätze, danach die Bälle
      margin:
        l.mode.kind === "goals"
          ? [diff, 0]
          : [Math.abs(sets[0] - sets[1]), diff]
    };
  });
  type Rated = (typeof games)[number];
  const byMargin = (a: Rated, b: Rated) =>
    a.margin[0]! - b.margin[0]! || a.margin[1]! - b.margin[1]!;
  const best = (
    kind: RecordKind,
    from: Rated[],
    compare: (a: Rated, b: Rated) => number
  ): RecordStat[] => {
    const top = from.toSorted(compare)[0];
    if (!top) return [];
    const all = from.filter(g => compare(g, top) === 0);
    return [{ kind, fixtures: all.map(g => g.fixture), total: top.total }];
  };
  const decided = games.filter(g => g.isDecided);
  // Gingen alle Spiele gleich aus, gibt es kein knappstes
  const differs = decided.some(g => byMargin(g, decided[0]!) !== 0);
  return [
    ...best("highest", decided, (a, b) => byMargin(b, a)),
    ...(differs ? best("closest", decided, byMargin) : []),
    // Mannschaftskämpfe haben immer gleich viele Einzel, das ist kein Rekord
    ...(new Set(games.map(g => g.total)).size > 1
      ? best("most", games, (a, b) => b.total - a.total)
      : [])
  ];
}

// Verteilung der Ergebnisse

export interface Spread {
  total: number;
  forfeits: number;
  home: number;
  draw: number;
  away: number;
  /** Satzergebnisse aus Sicht des Siegers, leer bei Torsportarten */
  scores: { score: string; count: number }[];
}

export function spreadStats(l: League): Spread {
  const games = played(l);
  const winners = games.map(g => winnerSide(g.result.sets));
  const count = (side: 0 | 1 | null) => winners.filter(w => w === side).length;
  const scores = new Map<string, number>();
  if (l.mode.kind === "bestOf")
    for (let lost = 0; lost < l.mode.sets; lost++)
      scores.set(`${l.mode.sets}:${lost}`, 0);
  if (l.mode.kind !== "goals")
    for (const { result } of games) {
      const score = tally(result.sets)
        .sets.toSorted((a, b) => b - a)
        .join(":");
      scores.set(score, (scores.get(score) ?? 0) + 1);
    }
  return {
    total: games.length,
    forfeits: counted(l).length - games.length,
    home: count(0),
    draw: count(null),
    away: count(1),
    scores: [...scores].map(([score, n]) => ({ score, count: n }))
  };
}
