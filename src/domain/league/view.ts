import { checksum } from "../checksum";
import { computeTable, type GroupTable } from "../table";
import type { Notice, PlayMode } from "../types";
import type { Fixture, League } from "./types";

export interface LeagueTable extends GroupTable {
  played: number;
  total: number;
  complete: boolean;
  out: ReadonlySet<string>;
}

/** Ohne Unentschieden braucht ein Torergebnis bei Gleichstand eine Entscheidung */
export const needsDecider = (mode: PlayMode): boolean =>
  mode.kind === "goals" && !mode.draws;

export function leagueTable(l: League): LeagueTable {
  const fixtures = l.fixtures ?? [];
  const results = fixtures.flatMap(f => l.results[f.id] ?? []);
  return {
    ...computeTable(
      l.teams.map(team => team.id),
      results,
      l.mode,
      l.tableRules,
      l.lots
    ),
    played: results.length,
    total: fixtures.length,
    complete: fixtures.length > 0 && results.length === fixtures.length,
    out: new Set()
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
      .filter(f => f.round === round)
      .flatMap(f => [f.home, f.away])
  );
  return l.teams.filter(team => !busy.has(team.id)).map(team => team.id);
}

/** Eine neue Nummer gibt es nur, wenn sich am Gedruckten etwas geändert hat */
export function nextLeagueNotice(l: League, now: string): Notice {
  const content = checksum(
    JSON.stringify([
      l.teams.map(({ id, name, venueId }) => [id, name, venueId]),
      l.venues.map(({ id, name, address }) => [id, name, address]),
      (l.fixtures ?? []).map(f => [f, l.appointments[f.id] ?? null])
    ])
  );
  return content === l.notice.content
    ? l.notice
    : { revision: l.notice.revision + 1, printedAt: now, content };
}

export function discardPlan(l: League): void {
  l.fixtures = null;
  l.appointments = {};
  l.results = {};
  l.lots = {};
}
