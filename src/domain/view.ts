import { winnerSide } from "./result";
import { slotKey } from "./slots";
import { computeTable, type GroupTable } from "./table";
import type {
  KnockoutMatch,
  KoStage,
  Match,
  MatchResult,
  PlayMode,
  Slot,
  Tournament
} from "./types";

export type Sides = [string | null, string | null];

export interface GroupView extends GroupTable {
  groupId: string;
  played: number;
  total: number;
  complete: boolean;
  /** Ausgefallene Teams, die ans Tabellenende gerückt sind */
  out: ReadonlySet<string>;
}

/**
 * walkover: entfällt durch einen Ausfall, der Gegner gewinnt kampflos,
 * void: entfällt oder zählt nicht mehr, ohne Sieger
 */
export type MatchStatus = "open" | "played" | "walkover" | "void";

export interface MatchView {
  match: Match;
  status: MatchStatus;
  /** Seite, die kampflos gewinnt, sonst null */
  walkoverWinner: 0 | 1 | null;
  /** Teams auf den beiden Plätzen, null solange sie nicht feststehen */
  teamIds: Sides;
  /** Wer nach heutigem Stand antreten müsste, weicht nur bei conflict ab */
  expected: Sides;
  /** Gespielt, aber nach heutigem Stand müssten andere Teams antreten */
  conflict: boolean;
}

export interface PlacingView {
  from: number;
  to: number;
  slot: Slot;
  teamId: string | null;
}

export interface TournamentView {
  groups: GroupView[];
  matches: MatchView[];
  placings: PlacingView[];
  conflicts: string[];
  /** Team auf einem Platz, null solange es nicht feststeht */
  resolve: (slot: Slot) => string | null;
  /**
   * Führt einen Platz so weit wie möglich zurück: auf das Team, oder nach
   * einem kampflosen Spiel auf den Platz des Gegners
   */
  trace: (slot: Slot) => Slot;
}

const MAIN_STAGES: Record<number, KoStage> = {
  2: "final",
  4: "sf",
  8: "qf",
  16: "r16",
  32: "r32"
};

export function koStage(match: KnockoutMatch): KoStage | null {
  if (match.bestPlace === 1) return MAIN_STAGES[match.size] ?? null;
  return match.bestPlace === 3 && match.size === 2 ? "third" : null;
}

export function matchMode(t: Tournament, match: Match): PlayMode {
  const changed = t.matchModes[match.id];
  if (changed) return changed;
  if (match.phase === "group") return t.groupMode;
  const stage = koStage(match);
  return (stage && t.stageModes[stage]) ?? t.knockoutMode;
}

/** Für die Tabelle: Alle Sätze gehen zu null verloren */
function walkoverResult(
  mode: PlayMode,
  teamIds: [string, string],
  winner: 0 | 1
): MatchResult {
  const set: [number, number] =
    winner === 0 ? [mode.setTarget, 0] : [0, mode.setTarget];
  return {
    sets: Array.from({ length: mode.sets }, () => set),
    teamIds,
    enteredAt: null
  };
}

/** Berechnet alles, was sich aus Auslosung, Ergebnissen und Ausfällen ergibt */
export function createView(t: Tournament): TournamentView {
  const draw = t.draw;
  if (!draw)
    return {
      groups: [],
      matches: [],
      placings: [],
      conflicts: [],
      resolve: () => null,
      trace: slot => slot
    };
  const { results, withdrawals } = t;
  const isOut = (slot: Slot) =>
    slot.kind === "team" && withdrawals[slot.teamId] !== undefined;

  type Outcome = Pick<MatchView, "status" | "walkoverWinner">;
  const outcomeOf = (match: Match, slots: [Slot, Slot]): Outcome => {
    if (
      match.phase === "group" &&
      slots.some(s => s.kind === "team" && withdrawals[s.teamId] === "void")
    )
      return { status: "void", walkoverWinner: null };
    if (results[match.id]) return { status: "played", walkoverWinner: null };
    const [a, b] = [isOut(slots[0]), isOut(slots[1])];
    if (!a && !b) return { status: "open", walkoverWinner: null };
    if (a && b) return { status: "void", walkoverWinner: null };
    return { status: "walkover", walkoverWinner: a ? 1 : 0 };
  };

  const groups = draw.groups.map((group): GroupView => {
    const counted: MatchResult[] = [];
    let open = 0;
    for (const m of draw.matches) {
      if (m.phase !== "group" || m.groupId !== group.id) continue;
      const { status, walkoverWinner } = outcomeOf(m, m.slots);
      const [a, b] = m.slots;
      if (status === "open") open++;
      else if (status === "played") counted.push(results[m.id]!);
      else if (
        walkoverWinner !== null &&
        a.kind === "team" &&
        b.kind === "team"
      )
        counted.push(
          walkoverResult(matchMode(t, m), [a.teamId, b.teamId], walkoverWinner)
        );
    }
    const out = new Set(
      group.teamIds.filter(
        id => withdrawals[id] === "void" || withdrawals[id] === "lost"
      )
    );
    return {
      groupId: group.id,
      played: counted.length,
      total: counted.length + open,
      complete: open === 0,
      ...computeTable(
        group.teamIds,
        counted,
        t.groupMode,
        t.tableRules,
        t.lots,
        out
      ),
      out
    };
  });

  const matchById = new Map(draw.matches.map(m => [m.id, m]));
  const known = new Map<string, Slot>();
  const trace = (slot: Slot): Slot => {
    const key = slotKey(slot);
    const result = known.get(key) ?? follow(slot);
    known.set(key, result);
    return result;
  };
  const follow = (slot: Slot): Slot => {
    if (slot.kind === "team") return slot;
    if (slot.kind === "rank") {
      const group = groups.find(g => g.groupId === slot.groupId);
      const row = group?.rows[slot.rank - 1];
      if (!group || !row) return slot;
      const team: Slot = { kind: "team", teamId: row.teamId };
      // Ausgefallene Teams sind Letzte, das steht sofort fest
      if (group.out.has(row.teamId)) return team;
      const undecided = group.ties.some(tie => tie.includes(row.teamId));
      return group.complete && !undecided ? team : slot;
    }
    const result = results[slot.matchId];
    if (result) {
      const winner = winnerSide(result.sets);
      if (winner === null) return slot;
      const side = slot.kind === "winner" ? winner : winner === 0 ? 1 : 0;
      return { kind: "team", teamId: result.teamIds[side] };
    }
    const match = matchById.get(slot.matchId);
    if (!match) return slot;
    const sides = match.slots.map(trace) as [Slot, Slot];
    if (!sides.some(isOut)) return slot;
    // Fallen beide aus, rückt eines nach und verliert auch dort kampflos
    const winner = isOut(sides[0]) ? 1 : 0;
    return sides[slot.kind === "winner" ? winner : winner === 0 ? 1 : 0];
  };
  const resolve = (slot: Slot): string | null => {
    const found = trace(slot);
    return found.kind === "team" ? found.teamId : null;
  };

  const matches = draw.matches.map((match): MatchView => {
    const slots = match.slots.map(trace) as [Slot, Slot];
    const expected: Sides = [resolve(match.slots[0]), resolve(match.slots[1])];
    const played = results[match.id]?.teamIds;
    return {
      match,
      ...outcomeOf(match, slots),
      teamIds: played ?? expected,
      expected,
      conflict:
        played !== undefined &&
        (played[0] !== expected[0] || played[1] !== expected[1])
    };
  });

  return {
    groups,
    matches,
    placings: draw.placings.map(p => ({ ...p, teamId: resolve(p.slot) })),
    conflicts: matches.filter(m => m.conflict).map(m => m.match.id),
    resolve,
    trace
  };
}

/** Spiele, die durch Ausfälle nicht mehr stattfinden */
export function cancelledMatches(view: TournamentView, t: Tournament) {
  return new Set(
    view.matches.flatMap(({ match, status }) =>
      (status === "walkover" || status === "void") && !t.results[match.id]
        ? match.id
        : []
    )
  );
}
