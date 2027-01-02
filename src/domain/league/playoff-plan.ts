import { needsRest, problemsOf } from "./check";
import { dayNumber, isoDate, weekdayOf } from "./dates";
import {
  allFixtures,
  firstPlayoffDay,
  playoffGames,
  playoffRounds,
  regularEnd,
  type Duel
} from "./playoffs";
import { needsDate, progressOf, statusOf } from "./status";
import type { League, PlayoffFormat, Playoffs } from "./types";
import { leagueTable } from "./view";

/** Setzliste, Termine und Folgen von Änderungen in den Play-offs */

export function createPlayoffs(
  size: Playoffs["size"],
  old: Playoffs | null = null
): Playoffs {
  const rounds = Math.log2(size);
  // Beim Wechsel der Größe behalten Halbfinale und Finale ihre Austragung
  const kept = (old?.formats ?? []).slice(-rounds);
  const added = Array.from(
    { length: rounds - kept.length },
    (): PlayoffFormat => "single"
  );
  return { size, formats: [...added, ...kept], seeds: null, deciders: {} };
}

export interface Seeding {
  teamIds: string[];
  /** Spiele der Hauptrunde ohne Ergebnis */
  open: number;
  /** tooFewTeams und tie verhindern den Beginn */
  problem: "tooFewTeams" | "tie" | null;
}

/** Wer nach der heutigen Tabelle dabei wäre */
export function seeding(l: League, size: number): Seeding {
  const { rows, ties, out } = leagueTable(l);
  const active = rows.map(r => r.teamId).filter(id => !out.has(id));
  const teamIds = active.slice(0, size);
  const { played, total } = progressOf(l);
  const isTied = ties.some(tie => tie.some(id => teamIds.includes(id)));
  return {
    teamIds,
    open: total - played,
    problem: active.length < size ? "tooFewTeams" : isTied ? "tie" : null
  };
}

/** Ob die Tabelle nach dem Beginn andere Teilnehmer oder Plätze ergibt */
export function seedsChanged(l: League): boolean {
  const seeds = l.playoffs?.seeds;
  if (!seeds || seeds.some(id => l.withdrawals[id])) return false;
  return seeding(l, seeds.length).teamIds.join() !== seeds.join();
}

/** Der jeweils nächste freie Heimtermin, mit Pause nach dem letzten Spiel */
function scheduleDuel(l: League, duel: Duel, today: string) {
  const floor = Math.max(
    dayNumber(firstPlayoffDay(l, today)),
    dayNumber(l.from!)
  );
  for (const game of duel.games) {
    if (l.appointments[game.id] || statusOf(l, game).kind !== "open") continue;
    const busy = allFixtures(l).flatMap(f => {
      const at = l.appointments[f.id];
      const isOwn = [f.home, f.away].some(id => duel.teams.includes(id));
      return at && isOwn && f.id !== game.id && needsDate(l, f)
        ? [dayNumber(at.date)]
        : [];
    });
    const { homeTimes } = l.teams.find(t => t.id === game.home)!;
    const find = (wantsRest: boolean) => {
      for (let day = floor; day <= dayNumber(l.to!); day++) {
        if (wantsRest && busy.some(other => needsRest(other, day))) continue;
        for (const { weekday, start } of homeTimes) {
          const at = { date: isoDate(day), start };
          if (weekday !== weekdayOf(day)) continue;
          if (problemsOf(l, game, at).length === 0) return at;
        }
      }
      return null;
    };
    const at = find(true) ?? find(false);
    if (at) l.appointments[game.id] = at;
  }
}

/** Setzt die Teilnehmer fest und vergibt Termine. Vorher seeding() prüfen. */
export function startPlayoffs(l: League, today: string): void {
  l.playoffs!.seeds = seeding(l, l.playoffs!.size).teamIds;
  l.playoffs!.deciders = {};
  for (const duel of playoffRounds(l)[0]!) scheduleDuel(l, duel, today);
}

const isPlayoffId = (id: string) => id.startsWith("p");

/** Nimmt den Beginn zurück, die Einstellungen bleiben */
export function resetPlayoffs(l: League): void {
  for (const part of [l.appointments, l.moved, l.results, l.forfeits])
    for (const id of Object.keys(part)) if (isPlayoffId(id)) delete part[id];
  l.playoffs!.seeds = null;
  l.playoffs!.deciders = {};
}

/**
 * Nach jeder Änderung: Neue Paarungen bekommen Termine, Termine von Paarungen,
 * die es so nicht mehr gibt, verschwinden.
 */
export function settlePlayoffs(l: League, before: League, today: string): void {
  if (!l.playoffs?.seeds) return;
  const key = ({ teams }: Duel) => teams.join("|");
  const old = new Map(
    playoffRounds(before)
      .flat()
      .map(d => [d.id, key(d)])
  );
  const isLonger = (l.to ?? "") > (before.to ?? "");
  for (const duel of playoffRounds(l).flat()) {
    if (!duel.isTied) delete l.playoffs.deciders[duel.id];
    if (old.get(duel.id) === key(duel)) {
      // Eine längere Saison schafft Platz für Spiele ohne Termin
      if (isLonger) scheduleDuel(l, duel, today);
      continue;
    }
    for (const part of [l.appointments, l.moved])
      for (const id of Object.keys(part))
        if (id.startsWith(`${duel.id}.`)) delete part[id];
    scheduleDuel(l, duel, today);
  }
}

/** Ob es Ergebnisse gibt, die nicht mehr zu den Paarungen passen */
export function hasStaleResults(l: League): boolean {
  const games = new Map(playoffGames(l).map(g => [g.id, g]));
  const pairOf = (id: string) => {
    const game = games.get(id);
    return game && !game.playoff.cancelled ? [game.home, game.away] : [];
  };
  return (
    Object.entries(l.results).some(
      ([id, { teamIds }]) =>
        isPlayoffId(id) && pairOf(id).join() !== teamIds.join()
    ) ||
    Object.entries(l.forfeits).some(
      ([id, winner]) => isPlayoffId(id) && !pairOf(id).includes(winner)
    )
  );
}

/** Ob die Hauptrunde noch Termine in den frei gehaltenen Wochen hat */
export function overlapsSeason(l: League): boolean {
  const end = regularEnd(l);
  return (l.fixtures ?? []).some(
    f => needsDate(l, f) && !!end && (l.appointments[f.id]?.date ?? "") > end
  );
}
