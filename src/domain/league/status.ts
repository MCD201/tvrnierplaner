import { walkoverResult } from "../result";
import type { MatchResult } from "../types";
import type { Fixture, League } from "./types";

/**
 * Wie es um ein Spiel steht. Alles, was Ergebnisse zählt oder Termine prüft,
 * geht von hier aus.
 *
 * forfeit: kampflos gewertet, void: entfällt und zählt nicht
 */
export type FixtureStatus =
  | { kind: "open" | "void"; result: null }
  | { kind: "played"; result: MatchResult }
  | {
      kind: "forfeit";
      result: MatchResult;
      winner: string;
      /** Folgt aus einem Rückzug und lässt sich nicht einzeln aufheben */
      byWithdrawal: boolean;
    };

export function statusOf(l: League, fixture: Fixture): FixtureStatus {
  const { id, home, away } = fixture;
  if (fixture.playoff?.cancelled) return { kind: "void", result: null };
  // In den Play-offs entscheidet ein Rückzug das ganze Duell, siehe playoffs.ts
  const gone = fixture.playoff
    ? []
    : [l.withdrawals[home], l.withdrawals[away]];
  if (gone.includes("void")) return { kind: "void", result: null };
  const forfeit = (winner: string, byWithdrawal: boolean): FixtureStatus => ({
    kind: "forfeit",
    result: walkoverResult(l.mode, [home, away], winner === home ? 0 : 1),
    winner,
    byWithdrawal
  });
  const awarded = l.forfeits[id];
  if (awarded) return forfeit(awarded, false);
  const result = l.results[id];
  if (result) return { kind: "played", result };
  if (gone[0] && gone[1]) return { kind: "void", result: null };
  if (gone[0] || gone[1]) return forfeit(gone[0] ? away : home, true);
  return { kind: "open", result: null };
}

/** Ob das Spiel seinen Termin wirklich braucht */
export function needsDate(l: League, fixture: Fixture): boolean {
  const status = statusOf(l, fixture);
  return !(
    status.kind === "void" ||
    (status.kind === "forfeit" && status.byWithdrawal)
  );
}

/** Ab dann darf der Terminplan nicht mehr neu entstehen */
export const isRunning = (l: League): boolean =>
  [l.results, l.forfeits, l.withdrawals].some(x => Object.keys(x).length > 0);

export function progressOf(l: League): { played: number; total: number } {
  const counted = (l.fixtures ?? [])
    .map(f => statusOf(l, f).kind)
    .filter(kind => kind !== "void");
  return {
    played: counted.filter(kind => kind !== "open").length,
    total: counted.length
  };
}

/**
 * Vorschlag für einen Rückzug: Hat das Team weniger als die Hälfte seiner
 * Spiele bestritten, zählt keines davon.
 */
export function withdrawalFacts(l: League, teamId: string) {
  const own = (l.fixtures ?? []).filter(
    f => f.home === teamId || f.away === teamId
  );
  const played = own.filter(f => l.results[f.id]).length;
  return {
    played,
    total: own.length,
    suggestion: played * 2 < own.length ? ("void" as const) : ("lost" as const)
  };
}
