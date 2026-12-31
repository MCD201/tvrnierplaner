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
 *
 * In die Trostrunde kommen die Verlierer der ersten Runde. Gibt es Freilose,
 * kommen die Verlierer der zweiten Runde dazu, damit auch dann niemand nach
 * einem Spiel fertig ist und genug Gegner da sind.
 */
export function buildBracket(
  entries: readonly Entry[],
  firstPlace: number,
  placement: Placement,
  firstRound = 1
): Bracket {
  const matches: UnnumberedKnockoutMatch[] = [];
  const placings: Placing[] = [];
  const byes = entries.filter(e => e === null).length;
  /** Runde, nach der die Trostrunde beginnt */
  const consolationAfter =
    placement !== "consolation" || entries.length < 8
      ? 0
      : byes === 0 || (entries.length === 8 && byes < 3)
        ? 1
        : 2;
  const waiting: Slot[] = [];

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

    const beaten = losers.filter(l => l !== null);
    const step = round - firstRound + 1;
    if (step < consolationAfter) waiting.push(...beaten);
    play(winners, place, round + 1);

    if (place === firstPlace && step <= consolationAfter) {
      if (step < consolationAfter) return;
      const consolation = buildBracket(
        consolationEntries(beaten, waiting, matches),
        firstPlace + winners.filter(w => w !== null).length,
        "none",
        round + 1
      );
      matches.push(...consolation.matches);
      placings.push(...consolation.placings);
      return;
    }

    const loserPlace = place + winners.filter(w => w !== null).length;
    const playOn =
      placement === "all" ||
      ((placement === "third" || placement === "consolation") &&
        size === 4 &&
        place === 1);
    if (playOn) {
      play(losers, loserPlace, round + 1);
      return;
    }
    for (const slot of beaten) {
      placings.push({
        from: loserPlace,
        to: loserPlace + beaten.length - 1,
        slot
      });
    }
  };

  play(entries, firstPlace, firstRound);
  return { matches, placings };
}

/** Startplätze eines reinen K.-o.-Turniers, bester Setzplatz zuerst */
export function seededEntries(ranked: readonly Slot[]): Entry[] {
  return seedPositions(nextPowerOfTwo(ranked.length)).map(
    seed => ranked[seed - 1] ?? null
  );
}

/**
 * Wer weiter gekommen ist, wird höher gesetzt. Die übrigen werden so gedreht,
 * dass möglichst niemand gleich wieder auf den trifft, der gegen seinen
 * Bezwinger verloren hat.
 */
function consolationEntries(
  late: readonly Slot[],
  early: readonly Slot[],
  matches: readonly UnnumberedKnockoutMatch[]
): Entry[] {
  const slotsOf = (slot: Slot | null | undefined) =>
    slot?.kind === "loser"
      ? (matches.find(m => m.id === slot.matchId)?.slots ?? [])
      : [];
  const rematches = (entries: Entry[]) => {
    let count = 0;
    for (let i = 0; i < entries.length; i += 2) {
      const [a, b] = [entries[i], entries[i + 1]];
      for (const [x, y] of [
        [a, b],
        [b, a]
      ])
        if (
          y?.kind === "loser" &&
          slotsOf(x).some(s => s.kind === "winner" && s.matchId === y.matchId)
        )
          count++;
    }
    return count;
  };
  let best = seededEntries([...late, ...early]);
  for (let shift = 1; shift < early.length && rematches(best) > 0; shift++) {
    const turned = [...early.slice(shift), ...early.slice(0, shift)];
    const next = seededEntries([...late, ...turned]);
    if (rematches(next) < rematches(best)) best = next;
  }
  return best;
}

type RankSlot = Extract<Slot, { kind: "rank" | "best" }>;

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
        if (a?.kind === "rank" && b?.kind === "rank" && a.groupId === b.groupId)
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
        if (!a || !b || a.rank !== b.rank || a.kind !== b.kind) continue;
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
