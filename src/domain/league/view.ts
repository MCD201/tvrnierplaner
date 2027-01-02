import { checksum } from "../checksum";
import { computeTable, type GroupTable } from "../table";
import type { MatchResult, Notice } from "../types";
import { playoffGames } from "./playoffs";
import { progressOf, statusOf } from "./status";
import type { Fixture, League } from "./types";

export interface LeagueTable extends GroupTable {
  played: number;
  total: number;
  complete: boolean;
  out: ReadonlySet<string>;
}

export interface TableScope {
  /** Nur Heim- oder nur Auswärtsspiele */
  side?: "home" | "away" | null;
  /** Nur Spiele bis zu diesem Spieltag */
  until?: number | null;
}

/** Summe der Punktabzüge je Team */
export function deductionsOf(l: League): Map<string, number> {
  const deductions = new Map<string, number>();
  for (const { teamId, points } of l.penalties)
    deductions.set(teamId, (deductions.get(teamId) ?? 0) + points);
  return deductions;
}

/**
 * Tabelle der Liga. Ausschnitte sind nur zur Ansicht: Dort bleiben gleich
 * gute Teams auf demselben Platz, und gelost wird nicht.
 */
export function leagueTable(
  l: League,
  { side = null, until = null }: TableScope = {}
): LeagueTable {
  const fixtures = (l.fixtures ?? []).filter(
    f => until === null || f.round <= until
  );
  const results = fixtures.flatMap(f => statusOf(l, f).result ?? []);
  // Ohne Team auf der anderen Seite zählt ein Ergebnis nur für eines der beiden
  const ofSide = ({ teamIds: [home, away], ...result }: MatchResult) => ({
    ...result,
    teamIds: (side === "home" ? [home, ""] : ["", away]) as [string, string]
  });
  const out = new Set(Object.keys(l.withdrawals));
  const isWhole = !side && until === null;
  const table = computeTable(
    l.teams.map(team => team.id),
    side ? results.map(ofSide) : results,
    l.mode,
    l.tableRules,
    isWhole ? l.lots : {},
    out,
    new Map(),
    side ? new Map() : deductionsOf(l)
  );
  const { played, total } = progressOf({ ...l, fixtures });
  return {
    ...table,
    ...(isWhole ? {} : { ties: [], lotted: [] }),
    played,
    total,
    complete: total > 0 && played === total,
    out
  };
}

/** Nach Datum und Uhrzeit, Spiele ohne Termin am Ende */
export function byDate(l: League, fixtures: readonly Fixture[]): Fixture[] {
  const key = ({ id }: Fixture) => l.appointments[id]?.date ?? "9999";
  return fixtures.toSorted(
    (a, b) =>
      key(a).localeCompare(key(b)) ||
      (l.appointments[a.id]?.start ?? 0) - (l.appointments[b.id]?.start ?? 0) ||
      a.number - b.number
  );
}

/** Spielfreie Teams eines Spieltags */
export function idleTeams(l: League, round: number): string[] {
  const busy = new Set(
    (l.fixtures ?? [])
      .filter(f => f.round === round && statusOf(l, f).kind !== "void")
      .flatMap(f => [f.home, f.away])
  );
  return l.teams
    .filter(team => !busy.has(team.id) && l.withdrawals[team.id] !== "void")
    .map(team => team.id);
}

/** Eine neue Nummer gibt es nur, wenn sich am Gedruckten etwas geändert hat */
export function nextLeagueNotice(l: League, now: string): Notice {
  const content = checksum(
    JSON.stringify([
      l.teams.map(({ id, name, venueId }) => [id, name, venueId]),
      l.venues.map(({ id, name, address }) => [id, name, address]),
      (l.fixtures ?? []).map(f => [f, l.appointments[f.id] ?? null]),
      // Nur wenn es welche gibt, damit ältere Ausdrucke gültig bleiben
      ...[
        l.moved,
        l.withdrawals,
        playoffGames(l).map(f => [f, l.appointments[f.id] ?? null])
      ].filter(x => Object.keys(x).length > 0)
    ])
  );
  return content === l.notice.content
    ? l.notice
    : { revision: l.notice.revision + 1, printedAt: now, content };
}

export function discardPlan(l: League): void {
  l.fixtures = null;
  l.appointments = {};
  l.moved = {};
  l.results = {};
  l.forfeits = {};
  l.withdrawals = {};
  l.lots = {};
}
