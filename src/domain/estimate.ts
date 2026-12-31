import type { Draw, Match, PlayMode, Slot } from "./types";

/**
 * Weil die Teams selbst pfeifen, bindet jedes Spiel drei Teams. Mehr Felder
 * als ein Drittel der Teams lassen sich nicht gleichzeitig nutzen.
 */
export function usableCourts(courts: number, teamCount: number): number {
  return Math.max(1, Math.min(courts, Math.floor(teamCount / 3)));
}

/**
 * Schätzt die Dauer in Minuten ohne zusätzliche Pausen. Das ist noch kein
 * Zeitplan: Schiedsrichter und Pausen kommen erst mit der Planung dazu.
 */
export function estimateMinutes(
  matches: readonly Match[],
  modeOf: (match: Match) => PlayMode,
  courts: number
): number {
  const minutes = new Map(matches.map(m => [m.id, modeOf(m).minutes]));
  const groupOpen = new Map<string, number>();
  for (const m of matches) {
    if (m.phase === "group")
      groupOpen.set(m.groupId, (groupOpen.get(m.groupId) ?? 0) + 1);
  }

  // Längste Kette, die in der K.-o.-Runde noch an einem Spiel hängt. Spiele
  // auf dem Weg ins Finale kommen damit vor den Platzierungsspielen.
  const chain = new Map<string, number>();
  for (const m of matches.toReversed()) {
    const length = (chain.get(m.id) ?? 0) + minutes.get(m.id)!;
    chain.set(m.id, length);
    for (const slot of m.slots) {
      if (slot.kind === "winner" || slot.kind === "loser")
        chain.set(slot.matchId, Math.max(chain.get(slot.matchId) ?? 0, length));
    }
  }

  const pending = matches.toSorted(
    (a, b) =>
      (a.phase === "knockout" && b.phase === "knockout"
        ? chain.get(b.id)! - chain.get(a.id)!
        : 0) || a.number - b.number
  );
  const freeAt = new Map<string, number>();
  const groupEnd = new Map<string, number>();
  const readyAt = (slot: Slot): number => {
    if (slot.kind === "team") return freeAt.get(slot.teamId) ?? 0;
    if (slot.kind === "rank")
      return groupOpen.get(slot.groupId)
        ? Infinity
        : groupEnd.get(slot.groupId)!;
    return freeAt.get(slot.matchId) ?? Infinity;
  };

  const courtFree = Array.from({ length: courts }, () => 0);
  let end = 0;
  while (pending.length > 0) {
    const court = courtFree.indexOf(Math.min(...courtFree));
    const now = courtFree[court]!;
    const ready = pending.map(m =>
      Math.max(readyAt(m.slots[0]), readyAt(m.slots[1]))
    );
    let next = ready.findIndex(r => r <= now);
    if (next === -1) next = ready.indexOf(Math.min(...ready));
    const match = pending.splice(next, 1)[0]!;
    const finish = Math.max(now, ready[next]!) + minutes.get(match.id)!;

    courtFree[court] = finish;
    freeAt.set(match.id, finish);
    for (const slot of match.slots)
      if (slot.kind === "team") freeAt.set(slot.teamId, finish);
    if (match.phase === "group") {
      groupOpen.set(match.groupId, groupOpen.get(match.groupId)! - 1);
      groupEnd.set(
        match.groupId,
        Math.max(groupEnd.get(match.groupId) ?? 0, finish)
      );
    }
    end = Math.max(end, finish);
  }
  return end;
}

/** Wie viele Spiele ein Team mindestens und höchstens bestreitet */
export function matchesPerTeam(draw: Draw): { min: number; max: number } {
  const next = new Map<string, Match>();
  const inGroup = new Map<string, number>();
  const starts: { slot: Slot; played: number }[] = [];
  const key = (slot: Slot) =>
    slot.kind === "team"
      ? slot.teamId
      : slot.kind === "rank"
        ? `${slot.rank}|${slot.groupId}`
        : `${slot.kind}|${slot.matchId}`;

  for (const match of draw.matches) {
    for (const slot of match.slots) {
      if (match.phase === "knockout") {
        next.set(key(slot), match);
        if (slot.kind === "team") starts.push({ slot, played: 0 });
      } else if (slot.kind === "team") {
        inGroup.set(slot.teamId, (inGroup.get(slot.teamId) ?? 0) + 1);
      }
    }
  }
  for (const group of draw.groups) {
    const played = inGroup.get(group.teamIds[0]!) ?? 0;
    group.teamIds.forEach((_, i) =>
      starts.push({
        slot: { kind: "rank", groupId: group.id, rank: i + 1 },
        played
      })
    );
  }

  const remaining = (slot: Slot): [number, number] => {
    const match = next.get(key(slot));
    if (!match) return [0, 0];
    const won = remaining({ kind: "winner", matchId: match.id });
    const lost = remaining({ kind: "loser", matchId: match.id });
    return [1 + Math.min(won[0], lost[0]), 1 + Math.max(won[1], lost[1])];
  };
  const counts = starts.map(({ slot, played }) =>
    remaining(slot).map(n => n + played)
  );
  return {
    min: Math.min(...counts.map(c => c[0]!)),
    max: Math.max(...counts.map(c => c[1]!))
  };
}
