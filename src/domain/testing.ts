import { createDraw, type Rng } from "./draw";
import { createView } from "./view";
import type { Format, MatchResult, SetScore, Team, Tournament } from "./types";
import { createTournament } from "./volleyball";

/** Hilfen für Tests, nicht Teil der App */

export function fixedRng(seed = 1): Rng {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

export function makeTeams(count: number, seeded = true): Team[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `t${i + 1}`,
    name: `Team ${i + 1}`,
    seed: seeded ? i + 1 : null
  }));
}

export function drawn(
  teamCount: number,
  format: Partial<Format>,
  seeded = true
): Tournament {
  const t = createTournament("Test", "test", "2027-01-01T00:00:00.000Z");
  t.teams = makeTeams(teamCount, seeded);
  t.format = { ...t.format, ...format };
  t.draw = createDraw(t.teams, t.format, fixedRng());
  return t;
}

export function enter(t: Tournament, matchId: string, sets: SetScore[]): void {
  const match = createView(t).matches.find(m => m.match.id === matchId);
  const [a, b] = match?.teamIds ?? [null, null];
  if (!a || !b) throw new Error(`${matchId} has no teams yet`);
  t.results[matchId] = {
    sets,
    teamIds: [a, b],
    enteredAt: null
  } satisfies MatchResult;
}

const strength = (teamId: string) => Number(teamId.slice(1));

/** Spielt alles durch, das Team mit der kleineren Nummer gewinnt immer */
export function playAll(t: Tournament): void {
  for (const { id } of t.draw!.matches) {
    const { teamIds } = createView(t).matches.find(m => m.match.id === id)!;
    const [a, b] = teamIds;
    if (!a || !b) throw new Error(`${id} has no teams yet`);
    const margin = Math.min(24, Math.abs(strength(a) - strength(b)));
    const set: SetScore =
      strength(a) < strength(b) ? [25, 25 - margin] : [25 - margin, 25];
    enter(t, id, [set, set]);
  }
}
