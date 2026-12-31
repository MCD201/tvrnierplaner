import { winnerSide } from "./result";
import { computeTable, type GroupTable } from "./table";
import type {
  KnockoutMatch,
  KoStage,
  Match,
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
}

export interface MatchView {
  match: Match;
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
  if (match.phase === "group") return t.groupMode;
  const stage = koStage(match);
  return (stage && t.stageModes[stage]) ?? t.knockoutMode;
}

/** Berechnet alles, was sich aus Auslosung und Ergebnissen ergibt */
export function createView(t: Tournament): TournamentView {
  const draw = t.draw;
  if (!draw)
    return {
      groups: [],
      matches: [],
      placings: [],
      conflicts: [],
      resolve: () => null
    };

  const groups = draw.groups.map((group): GroupView => {
    const matches = draw.matches.filter(
      m => m.phase === "group" && m.groupId === group.id
    );
    const results = matches.flatMap(m => t.results[m.id] ?? []);
    return {
      groupId: group.id,
      played: results.length,
      total: matches.length,
      complete: results.length === matches.length,
      ...computeTable(group.teamIds, results, t.groupMode, t.tableRules, t.lots)
    };
  });

  const resolve = (slot: Slot): string | null => {
    if (slot.kind === "team") return slot.teamId;
    if (slot.kind === "rank") {
      const group = groups.find(g => g.groupId === slot.groupId);
      const row = group?.rows[slot.rank - 1];
      if (!group?.complete || !row) return null;
      const undecided = group.ties.some(tie => tie.includes(row.teamId));
      return undecided ? null : row.teamId;
    }
    const result = t.results[slot.matchId];
    const winner = result ? winnerSide(result.sets) : null;
    if (!result || winner === null) return null;
    const side = slot.kind === "winner" ? winner : winner === 0 ? 1 : 0;
    return result.teamIds[side];
  };

  const matches = draw.matches.map((match): MatchView => {
    const expected: Sides = [resolve(match.slots[0]), resolve(match.slots[1])];
    const played = t.results[match.id]?.teamIds;
    return {
      match,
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
    resolve
  };
}
