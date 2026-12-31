import { bestSlots, slotKey } from "./slots";
import type { Draw, Match, Slot } from "./types";

/**
 * Weil die Teams selbst pfeifen, bindet jedes Spiel drei Teams. Mehr Felder
 * als ein Drittel der Teams lassen sich nicht gleichzeitig nutzen.
 */
export function usableCourts(courts: number, teamCount: number): number {
  return Math.max(1, Math.min(courts, Math.floor(teamCount / 3)));
}

/** Wie viele Spiele ein Team mindestens und höchstens bestreitet */
export function matchesPerTeam(draw: Draw): { min: number; max: number } {
  const rounds = draw.matches.flatMap(m =>
    m.slots.flatMap(s => (s.kind === "seat" ? s.round : []))
  );
  if (rounds.length > 0) {
    const max = Math.max(...rounds);
    return { min: max - (draw.groups[0]!.teamIds.length % 2), max };
  }

  const next = new Map<string, Match>();
  const inGroup = new Map<string, number>();
  const starts: { slot: Slot; played: number }[] = [];
  const bests = bestSlots(draw);

  for (const match of draw.matches) {
    for (const slot of match.slots) {
      if (match.phase === "knockout") {
        next.set(slotKey(slot), match);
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
    if (slot.kind === "rank" && slot.rank === bests[0]?.rank) {
      const ways = bests.map(remaining);
      return [
        Math.min(...ways.map(w => w[0])),
        Math.max(...ways.map(w => w[1]))
      ];
    }
    const match = next.get(slotKey(slot));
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
