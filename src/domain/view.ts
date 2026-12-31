import { regularSets, winnerSide } from "./result";
import { slotKey } from "./slots";
import { compareAcross, computeTable, type GroupTable } from "./table";
import type {
  Draw,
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

/** Vergleich der Nächstplatzierten aller Gruppen, etwa der Gruppendritten */
export interface WildcardView extends GroupTable {
  rank: number;
  /** So viele davon kommen in die Hauptrunde */
  places: number;
  complete: boolean;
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
  /** null, wenn niemand über den Vergleich weiterkommt */
  wildcards: WildcardView | null;
  /** Schweizer System: Teams mit Freilos je Runde, auch in der laufenden */
  byes: Map<number, string[]>;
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
  /** Schweizer System: Das Los blieb nach einem Ausfall leer */
  isEmpty: (slot: Slot) => boolean;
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

/** Ob dieses Spiel einen Sieger braucht */
export const mustDecide = (match: Match, mode: PlayMode): boolean =>
  match.phase === "knockout" || !mode.draws;

/** Für die Tabelle: Alle Sätze gehen zu null verloren */
function walkoverResult(
  mode: PlayMode,
  teamIds: [string, string],
  winner: 0 | 1
): MatchResult {
  const set: [number, number] =
    winner === 0 ? [mode.setTarget, 0] : [0, mode.setTarget];
  return {
    sets: Array.from({ length: regularSets(mode) }, () => set),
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
      wildcards: null,
      byes: new Map(),
      matches: [],
      placings: [],
      conflicts: [],
      resolve: () => null,
      trace: slot => slot,
      isEmpty: () => false
    };
  const { results, withdrawals } = t;
  const isOut = (slot: Slot) =>
    slot.kind === "team" && withdrawals[slot.teamId] !== undefined;

  const seat = (slot: Slot) =>
    slot.kind === "seat" ? t.pairings[slot.round]?.[slot.index] : undefined;
  const isEmpty = (slot: Slot) => seat(slot) === null;
  /** Setzt für ein Los das Team ein, sobald die Runde ausgelost ist */
  const seated = (slot: Slot): Slot => {
    const teamId = seat(slot);
    return teamId ? { kind: "team", teamId } : slot;
  };

  type Outcome = Pick<MatchView, "status" | "walkoverWinner">;
  const outcomeOf = (match: Match, slots: [Slot, Slot]): Outcome => {
    if (
      match.phase === "group" &&
      slots.some(
        s =>
          isEmpty(s) || (s.kind === "team" && withdrawals[s.teamId] === "void")
      )
    )
      return { status: "void", walkoverWinner: null };
    if (results[match.id]) return { status: "played", walkoverWinner: null };
    const [a, b] = [isOut(slots[0]), isOut(slots[1])];
    if (!a && !b) return { status: "open", walkoverWinner: null };
    if (a && b) return { status: "void", walkoverWinner: null };
    return { status: "walkover", walkoverWinner: a ? 1 : 0 };
  };

  const byes = swissByes(t, draw);
  const groups = draw.groups.map((group): GroupView => {
    const counted: MatchResult[] = [];
    const openRounds = new Set<number>();
    let open = 0;
    for (const m of draw.matches) {
      if (m.phase !== "group" || m.groupId !== group.id) continue;
      const [a, b] = m.slots.map(seated) as [Slot, Slot];
      const { status, walkoverWinner } = outcomeOf(m, [a, b]);
      if (status === "open") {
        open++;
        openRounds.add(m.round);
      } else if (status === "played") counted.push(results[m.id]!);
      else if (
        walkoverWinner !== null &&
        a.kind === "team" &&
        b.kind === "team"
      )
        counted.push(
          walkoverResult(matchMode(t, m), [a.teamId, b.teamId], walkoverWinner)
        );
    }
    // Ein Freilos zählt erst, wenn auch die anderen gespielt haben
    const byeCount = new Map<string, number>();
    for (const [round, teamIds] of byes)
      if (!openRounds.has(round))
        for (const id of teamIds) byeCount.set(id, (byeCount.get(id) ?? 0) + 1);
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
        out,
        byeCount
      ),
      out
    };
  });

  const wildcards = compareNextRanked(t, groups);
  const best = assignBest(draw, wildcards, groups);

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
    if (slot.kind === "seat") return seated(slot);
    if (slot.kind === "best") {
      const teamId = best.get(slot.index);
      return teamId ? { kind: "team", teamId } : slot;
    }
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
    wildcards,
    byes,
    matches,
    placings: draw.placings.map(p => ({ ...p, teamId: resolve(p.slot) })),
    conflicts: matches.filter(m => m.conflict).map(m => m.match.id),
    resolve,
    trace,
    isEmpty
  };
}

/** Wer in welcher Runde des Schweizer Systems keinen Gegner hat */
function swissByes(t: Tournament, draw: Draw): Map<number, string[]> {
  const byes = new Map<number, string[]>();
  if (t.format.kind !== "swiss") return byes;
  for (let round = 1; round <= t.format.rounds; round++) {
    const seats =
      round === 1 ? draw.groups[0]!.teamIds : (t.pairings[round] ?? []);
    const matched = new Set<string>();
    for (const { phase, round: other, slots } of draw.matches) {
      if (phase !== "group" || other !== round) continue;
      const pair = slots.map(s =>
        s.kind === "team" ? s.teamId : s.kind === "seat" && seats[s.index]
      );
      if (pair.every(Boolean)) for (const id of pair) matched.add(id as string);
    }
    const free = seats.flatMap(id => (id && !matched.has(id) ? id : []));
    if (free.length > 0) byes.set(round, free);
  }
  return byes;
}

function compareNextRanked(
  t: Tournament,
  groups: readonly GroupView[]
): WildcardView | null {
  if (t.format.kind !== "groupsKnockout" || t.format.wildcards === 0)
    return null;
  const { qualifiers, wildcards: places } = t.format;
  const rows = groups.flatMap(g => g.rows[qualifiers] ?? []);
  const out = new Set(
    groups.flatMap(g =>
      rows.flatMap(r => (g.out.has(r.teamId) ? r.teamId : []))
    )
  );
  // Vorher könnte noch jemand anderes auf diesem Gruppenplatz landen
  const isSettled = groups.every(
    g =>
      g.complete &&
      !g.ties.some(tie => rows.some(row => tie.includes(row.teamId)))
  );
  return {
    rank: qualifiers + 1,
    places,
    complete: isSettled,
    ...compareAcross(rows, t.tableRules, t.lots, places, out),
    out
  };
}

/**
 * Verteilt die besten Gruppendritten auf ihre Plätze im Turnierbaum. Wer besser
 * ist, bekommt den vorderen Platz, außer er träfe dort gleich wieder auf ein
 * Team aus seiner Gruppe und lässt sich das vermeiden.
 */
function assignBest(
  draw: Draw,
  wildcards: WildcardView | null,
  groups: readonly GroupView[]
): Map<number, string> {
  const result = new Map<number, string>();
  if (!wildcards?.complete || wildcards.ties.length > 0) return result;
  const { rows, places } = wildcards;
  const groupOf = (teamId: string) =>
    groups.find(g => g.rows.some(r => r.teamId === teamId))?.groupId;
  const opponentGroup = new Map<number, string>();
  for (const { slots } of draw.matches)
    for (const [a, b] of [slots, slots.toReversed()] as [Slot, Slot][])
      if (a.kind === "best" && b.kind === "rank")
        opponentGroup.set(a.index, b.groupId);

  const advancing = rows.slice(0, places).map(r => r.teamId);
  const fits = (teamId: string, index: number) =>
    opponentGroup.get(index) !== groupOf(teamId);
  /** Sucht für ein Team einen Platz und verschiebt dafür notfalls andere */
  const place = (teamId: string, tried: Set<number>): boolean => {
    for (let index = 1; index <= places; index++) {
      if (tried.has(index) || !fits(teamId, index)) continue;
      tried.add(index);
      const holder = result.get(index);
      if (holder === undefined || place(holder, tried)) {
        result.set(index, teamId);
        return true;
      }
    }
    return false;
  };
  const left = advancing.filter(id => !place(id, new Set()));
  for (let index = 1; index <= places && left.length > 0; index++)
    if (!result.has(index)) result.set(index, left.shift()!);
  rows
    .slice(places)
    .forEach((row, i) => result.set(places + 1 + i, row.teamId));
  return result;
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
