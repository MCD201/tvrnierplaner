import type { KnockoutMatch, Placement, Placing, Slot } from "./types";

/** null steht für ein Freilos */
type Entry = Slot | null;

export type UnnumberedKnockoutMatch = Omit<KnockoutMatch, "number">;

export interface Bracket {
  matches: UnnumberedKnockoutMatch[];
  placings: Placing[];
}

export function nextPowerOfTwo(n: number): number {
  let size = 1;
  while (size < n) size *= 2;
  return size;
}

/**
 * Reihenfolge der Setzplätze im Turnierbaum, z. B. 1-8, 4-5, 2-7, 3-6.
 * Die Stärksten treffen so spät wie möglich aufeinander, und fehlende
 * Teilnehmer werden zu Freilosen für die Topgesetzten.
 */
export function seedPositions(size: number): number[] {
  let positions = [1];
  while (positions.length < size) {
    const sum = positions.length * 2 + 1;
    positions = positions.flatMap(seed => [seed, sum - seed]);
  }
  return positions;
}

/**
 * Baut aus den Startplätzen alle Spiele einer K.-o.-Runde.
 *
 * Sieger spielen um die obere Hälfte der Plätze weiter, Verlierer je nach
 * `placement` um die untere. Trifft jemand auf ein Freilos, entsteht kein
 * Spiel und der Startplatz rückt direkt weiter.
 */
export function buildBracket(
  entries: readonly Entry[],
  firstPlace: number,
  placement: Placement
): Bracket {
  const matches: UnnumberedKnockoutMatch[] = [];
  const placings: Placing[] = [];

  const play = (current: readonly Entry[], place: number, round: number) => {
    const size = current.length;
    const present = current.filter(e => e !== null);
    if (present.length === 0) return;
    if (size === 1) {
      placings.push({ from: place, to: place, slot: present[0]! });
      return;
    }

    const winners: Entry[] = [];
    const losers: Entry[] = [];
    for (let index = 0; index < size / 2; index++) {
      const a = current[index * 2] ?? null;
      const b = current[index * 2 + 1] ?? null;
      if (!a || !b) {
        winners.push(a ?? b);
        losers.push(null);
        continue;
      }
      const id = `k-${place}-${size}-${index + 1}`;
      matches.push({
        id,
        phase: "knockout",
        round,
        bestPlace: place,
        worstPlace: place + present.length - 1,
        size,
        index,
        slots: [a, b]
      });
      winners.push({ kind: "winner", matchId: id });
      losers.push({ kind: "loser", matchId: id });
    }

    play(winners, place, round + 1);

    const loserPlace = place + winners.filter(w => w !== null).length;
    const playOn =
      placement === "all" ||
      (placement === "third" && size === 4 && place === 1);
    if (playOn) {
      play(losers, loserPlace, round + 1);
      return;
    }
    const out = losers.filter(l => l !== null);
    for (const slot of out) {
      placings.push({
        from: loserPlace,
        to: loserPlace + out.length - 1,
        slot
      });
    }
  };

  play(entries, firstPlace, 1);
  return { matches, placings };
}

/** Startplätze eines reinen K.-o.-Turniers, bester Setzplatz zuerst */
export function seededEntries(ranked: readonly Slot[]): Entry[] {
  return seedPositions(nextPowerOfTwo(ranked.length)).map(
    seed => ranked[seed - 1] ?? null
  );
}

type RankSlot = Extract<Slot, { kind: "rank" }>;

/** Runde, in der zwei Startplätze frühestens aufeinandertreffen */
function meetingRound(a: number, b: number): number {
  let round = 0;
  while (a !== b) {
    a >>= 1;
    b >>= 1;
    round++;
  }
  return round;
}

/**
 * Startplätze nach einer Gruppenphase. Gruppensieger werden wie eine Setzliste
 * verteilt. Die weiteren Plätze werden so getauscht, dass Teams aus derselben
 * Gruppe möglichst spät wieder aufeinandertreffen.
 */
export function crossedEntries(ranked: readonly RankSlot[]): Entry[] {
  const entries = seededEntries(ranked) as (RankSlot | null)[];
  const rounds = Math.log2(entries.length);

  const cost = () => {
    let sum = 0;
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const a = entries[i];
        const b = entries[j];
        if (a && b && a.groupId === b.groupId)
          sum += 1000 ** (rounds - meetingRound(i, j));
      }
    }
    return sum;
  };

  let best = cost();
  for (;;) {
    let swap: [number, number] | null = null;
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const a = entries[i];
        const b = entries[j];
        if (!a || !b || a.rank !== b.rank) continue;
        entries[i] = b;
        entries[j] = a;
        const c = cost();
        if (c < best) {
          best = c;
          swap = [i, j];
        }
        entries[i] = a;
        entries[j] = b;
      }
    }
    if (!swap) return entries;
    const [i, j] = swap;
    [entries[i], entries[j]] = [entries[j]!, entries[i]!];
  }
}
