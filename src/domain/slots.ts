import type { Draw, Match, Slot } from "./types";

export function slotKey(slot: Slot): string {
  if (slot.kind === "team") return `team|${slot.teamId}`;
  if (slot.kind === "rank") return `rank|${slot.groupId}|${slot.rank}`;
  if (slot.kind === "best") return `best|${slot.rank}|${slot.index}`;
  if (slot.kind === "seat") return `seat|${slot.round}|${slot.index}`;
  return `${slot.kind}|${slot.matchId}`;
}

const slotRank = (slot: Slot) =>
  slot.kind === "rank" || slot.kind === "best" ? slot.rank : null;

/** Alle Plätze "bester Gruppendritter" der Auslosung */
export function bestSlots(draw: Draw) {
  const found = new Map<number, Extract<Slot, { kind: "best" }>>();
  for (const slot of [
    ...draw.matches.flatMap(m => m.slots),
    ...draw.placings.map(p => p.slot)
  ])
    if (slot.kind === "best") found.set(slot.index, slot);
  return [...found.values()];
}

export type Resolve = (slot: Slot) => string | null;

/**
 * Prüft, ob auf zwei Plätzen dasselbe Team stehen kann.
 *
 * Solange Ergebnisse fehlen, wird über die Herkunft entschieden: Sieger und
 * Verlierer desselben Spiels sind nie gleich, "1. Gruppe A" und ein Team aus
 * Gruppe A dagegen möglicherweise schon.
 */
export function slotComparer(draw: Draw, trace: (slot: Slot) => Slot) {
  const order = new Map(draw.matches.map((m, i) => [m.id, i]));
  const byId = new Map(draw.matches.map(m => [m.id, m]));
  const members = new Map(draw.groups.map(g => [g.id, new Set(g.teamIds)]));

  const mayBeSame = (first: Slot, second: Slot): boolean => {
    let a = trace(first);
    let b = trace(second);
    const position = (s: Slot) =>
      s.kind === "winner" || s.kind === "loser" ? order.get(s.matchId)! : -1;
    // a ist danach der Platz, der später im Turnier entsteht
    if (position(a) < position(b)) [a, b] = [b, a];

    if (a.kind === "winner" || a.kind === "loser") {
      if (
        (b.kind === "winner" || b.kind === "loser") &&
        a.matchId === b.matchId
      )
        return a.kind === b.kind;
      return byId.get(a.matchId)!.slots.some(s => mayBeSame(s, b));
    }
    if (a.kind === "seat" || b.kind === "seat")
      // Zwei Lose derselben Runde sind verschiedene Teams, sonst ist alles möglich
      return a.kind === "seat" && b.kind === "seat" && a.round === b.round
        ? a.index === b.index
        : true;
    if (a.kind === "best" || b.kind === "best") {
      if (a.kind === "best" && b.kind === "best") return a.index === b.index;
      const [best, other] = a.kind === "best" ? [a, b] : [b, a];
      return other.kind !== "rank" || slotRank(best) === other.rank;
    }
    if (a.kind === "rank" && b.kind === "rank")
      return a.groupId === b.groupId && a.rank === b.rank;
    if (a.kind === "team" && b.kind === "team") return a.teamId === b.teamId;
    const [rank, team] = a.kind === "rank" ? [a, b] : [b, a];
    return (
      rank.kind === "rank" &&
      team.kind === "team" &&
      members.get(rank.groupId)!.has(team.teamId)
    );
  };
  return mayBeSame;
}

/** Spiele, die beendet sein müssen, bevor feststeht, wer auf dem Platz steht */
export function prerequisites(slot: Slot, matches: readonly Match[]): string[] {
  if (slot.kind === "team") return [];
  if (slot.kind === "rank")
    return matches.flatMap(m =>
      m.phase === "group" && m.groupId === slot.groupId ? m.id : []
    );
  if (slot.kind === "best")
    return matches.flatMap(m => (m.phase === "group" ? m.id : []));
  if (slot.kind === "seat")
    return matches.flatMap(m =>
      m.phase === "group" && m.round < slot.round ? m.id : []
    );
  return [slot.matchId];
}
