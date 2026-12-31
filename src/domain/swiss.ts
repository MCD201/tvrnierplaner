import { shuffle, type Rng } from "./draw";
import { replaceReferees } from "./plan";
import { endOf, startOf } from "./time";
import type { GroupMatch, Tournament } from "./types";
import { createView } from "./view";

/**
 * Schweizer System: Eine Runde wird erst ausgelost, wenn die vorige gespielt
 * ist. Der Zeitplan steht trotzdem von Anfang an, er rechnet mit Losen. Beim
 * Auslosen bekommt jedes Los ein Team.
 */
export interface SwissState {
  rounds: number;
  /** Die zuletzt ausgeloste Runde */
  current: number;
  /** Offene Spiele der laufenden Runde */
  open: number;
  /** Runde, die jetzt ausgelost werden kann, sonst null */
  next: number | null;
  /** Die laufende Runde lässt sich neu auslosen, weil noch nichts gespielt ist */
  canRedraw: boolean;
}

const swissRound = (t: Tournament, round: number) =>
  (t.draw?.matches ?? []).filter(
    (m): m is GroupMatch => m.phase === "group" && m.round === round
  );

export function swissState(t: Tournament): SwissState | null {
  if (t.format.kind !== "swiss" || !t.draw) return null;
  const { rounds } = t.format;
  const current = Math.max(1, ...Object.keys(t.pairings).map(Number));
  const inRound = new Set(swissRound(t, current).map(m => m.id));
  const { matches } = createView(t);
  // Auch eine gelöschte Eingabe aus einer früheren Runde muss erst zurück
  const missing = matches.some(
    ({ match, status }) =>
      match.phase === "group" && match.round <= current && status === "open"
  );
  return {
    rounds,
    current,
    open: matches.filter(m => inRound.has(m.match.id) && m.status === "open")
      .length,
    next: !missing && current < rounds ? current + 1 : null,
    canRedraw: current > 1 && ![...inRound].some(id => t.results[id])
  };
}

/** Steht für das Freilos bei ungerader Teamzahl */
const BYE = "";
type Pair = [string, string];

const REPEAT = 1e6;

/**
 * Paart Nachbarn in der Tabelle, ohne eine Begegnung zu wiederholen. Zwei Paare
 * tauschen so lange ihre Gegner, bis es nicht mehr besser wird. Bei höchstens
 * halb so vielen Runden wie Teams findet das immer eine Lösung ohne
 * Wiederholung, weil dann jedes Team genug mögliche Gegner hat.
 */
export function pairNeighbours(
  ranked: readonly string[],
  met: ReadonlySet<string>
): Pair[] {
  const position = new Map(ranked.map((id, i) => [id, i]));
  const cost = (a: string, b: string) =>
    (position.get(a)! - position.get(b)!) ** 2 +
    (met.has(pairKey(a, b)) ? REPEAT : 0);
  const pairs: Pair[] = [];
  for (let i = 0; i + 1 < ranked.length; i += 2)
    pairs.push([ranked[i]!, ranked[i + 1]!]);

  for (let improved = true; improved;) {
    improved = false;
    for (let i = 0; i < pairs.length; i++)
      for (let j = i + 1; j < pairs.length; j++) {
        const [a, b] = pairs[i]!;
        const [c, d] = pairs[j]!;
        const now = cost(a, b) + cost(c, d);
        const options: [Pair, Pair][] = [
          [
            [a, c],
            [b, d]
          ],
          [
            [a, d],
            [b, c]
          ]
        ];
        for (const [first, second] of options)
          if (cost(...first) + cost(...second) < now) {
            pairs[i] = first;
            pairs[j] = second;
            improved = true;
            break;
          }
      }
  }
  return pairs;
}

export const pairKey = (a: string, b: string) => [a, b].toSorted().join("|");

/** Lost die nächste Runde aus, oder die laufende noch einmal */
export function drawRound(t: Tournament, round: number, rng: Rng): void {
  // Nur was vorher war, darf in die Paarungen eingehen
  delete t.pairings[round];
  const view = createView(t);
  const rows = view.groups[0]!.rows.filter(r => !t.withdrawals[r.teamId]);
  const ranks = [...new Set(rows.map(r => r.rank))].toSorted((a, b) => a - b);
  const ranked = ranks.flatMap(rank =>
    shuffle(
      rows.filter(r => r.rank === rank).map(r => r.teamId),
      rng
    )
  );

  const met = new Set<string>();
  for (const { match, teamIds } of view.matches)
    if (match.phase === "group" && match.round < round) {
      const [a, b] = teamIds;
      if (a && b) met.add(pairKey(a, b));
    }
  for (const teamIds of view.byes.values())
    for (const id of teamIds) met.add(pairKey(id, BYE));

  if (ranked.length % 2 === 1) ranked.push(BYE);
  const pairs = pairNeighbours(ranked, met).toSorted(
    (a, b) => rankOf(ranked, a) - rankOf(ranked, b)
  );
  t.pairings[round] = assignSeats(t, round, pairs);
  if (t.plan) replaceReferees(t);
}

const rankOf = (ranked: readonly string[], pair: Pair) =>
  Math.min(...pair.map(id => ranked.indexOf(id)));

/**
 * Verteilt die Paare auf die Spiele der Runde. Die Zeiten stehen fest, aber wer
 * wann spielt, ist noch frei: Wer gerade gespielt hat, soll möglichst nicht
 * gleich wieder dran sein, und alle sollen gleich oft pfeifen.
 */
function assignSeats(
  t: Tournament,
  round: number,
  pairs: readonly Pair[]
): (string | null)[] {
  const matches = swissRound(t, round);
  const teamCount = t.draw!.groups[0]!.teamIds.length;
  const entries = t.plan?.entries ?? {};
  const seats: (string | null)[] = Array.from(
    { length: 2 * matches.length + (teamCount % 2) },
    () => null
  );
  const real = pairs.filter(p => !p.includes(BYE));
  const free = pairs.find(p => p.includes(BYE))?.find(id => id !== BYE) ?? null;
  // Nach Ausfällen bleiben die spätesten Spiele der Runde leer
  const order = matches
    .map((match, i) => ({ i, entry: entries[match.id] }))
    .toSorted((a, b) =>
      a.entry && b.entry ? startOf(a.entry) - startOf(b.entry) : a.i - b.i
    )
    .map(({ i }) => i);
  real.forEach(([a, b], n) => {
    seats[order[n]! * 2] = a;
    seats[order[n]! * 2 + 1] = b;
  });
  if (free) seats[seats.indexOf(null)] = free;
  if (!t.plan) return seats;

  const { resolve } = createView(t);
  const lastEnd = new Map<string, number>();
  const duties = new Map<string, number>();
  for (const m of t.draw!.matches) {
    const entry = entries[m.id];
    if (!entry || m.phase !== "group" || m.round >= round) continue;
    for (const slot of m.slots) {
      const id = resolve(slot);
      if (id) lastEnd.set(id, Math.max(lastEnd.get(id) ?? 0, endOf(entry)));
    }
    const referee = entry.referee && resolve(entry.referee);
    if (referee) duties.set(referee, (duties.get(referee) ?? 0) + 1);
  }
  const whistles = seats.map(() => 0);
  for (const m of matches) {
    const referee = entries[m.id]?.referee;
    if (referee?.kind === "seat" && referee.round === round)
      whistles[referee.index]!++;
  }

  const seatCost = (index: number): number => {
    const id = seats[index];
    const count = whistles[index]!;
    if (!id) return count * 1000;
    const entry = entries[matches[index >> 1]?.id ?? ""];
    const again = entry && lastEnd.get(id) === startOf(entry) ? 40 : 0;
    return ((duties.get(id) ?? 0) + count) ** 2 * 10 + again;
  };
  const costOf = (...indexes: number[]) =>
    indexes.reduce((sum, i) => sum + seatCost(i), 0);
  /** Tauscht zwei Paare oder die Seiten eines Paars, wenn es dadurch besser wird */
  const trySwap = (from: number[], to: number[]): boolean => {
    const all = [...new Set([...from, ...to])];
    const before = costOf(...all);
    const old = all.map(i => seats[i]!);
    const moved = to.map(i => seats[i]!);
    from.forEach((i, n) => (seats[to[n]!] = old[all.indexOf(i)]!));
    if (from[0] !== to[1]) from.forEach((i, n) => (seats[i] = moved[n]!));
    if (costOf(...all) < before) return true;
    all.forEach((i, n) => (seats[i] = old[n]!));
    return false;
  };
  const isFull = (match: number) =>
    seats[2 * match] && seats[2 * match + 1] && match < matches.length;
  for (let improved = true; improved;) {
    improved = false;
    for (let i = 0; i < matches.length; i++) {
      if (!isFull(i)) continue;
      const mine = [2 * i, 2 * i + 1];
      if (trySwap(mine, mine.toReversed())) improved = true;
      for (let j = i + 1; j < matches.length; j++) {
        if (!isFull(j)) continue;
        const other = [2 * j, 2 * j + 1];
        if (trySwap(mine, other) || trySwap(mine, other.toReversed()))
          improved = true;
      }
    }
  }
  return seats;
}
