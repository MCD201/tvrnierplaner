import {
  buildBracket,
  crossedEntries,
  seededEntries,
  type Bracket
} from "./bracket";
import type {
  Draw,
  Format,
  Group,
  GroupMatch,
  KnockoutMatch,
  Placing,
  Slot,
  Team
} from "./types";

export const MAX_TEAMS = 64;

/** Zufallszahl in [0, 1), austauschbar für Tests */
export type Rng = () => number;

export type FormatIssue =
  | "tooFewTeams"
  | "tooManyTeams"
  | "tooManyGroups"
  | "tooManyQualifiers"
  | "tooManyWildcards"
  | "tooManyRounds";

/**
 * So viele Runden lassen sich sicher ohne Wiederholung auslosen, egal wie die
 * Spiele ausgehen.
 */
export const maxSwissRounds = (teamCount: number) => Math.ceil(teamCount / 2);

/** Gruppen, in denen es den ersten Platz hinter den Qualifizierten gibt */
function nextRanked({ groupCount, qualifiers }: Format, teamCount: number) {
  const smallest = Math.floor(teamCount / groupCount);
  if (qualifiers < smallest) return groupCount;
  return qualifiers === smallest ? teamCount % groupCount : 0;
}

export function checkFormat(format: Format, teamCount: number): FormatIssue[] {
  if (teamCount < 2) return ["tooFewTeams"];
  if (teamCount > MAX_TEAMS) return ["tooManyTeams"];
  if (format.kind === "swiss")
    return format.rounds > maxSwissRounds(teamCount) ? ["tooManyRounds"] : [];
  if (format.kind !== "groupsKnockout") return [];
  if (teamCount < format.groupCount * 2) return ["tooManyGroups"];
  const smallestGroup = Math.floor(teamCount / format.groupCount);
  if (format.qualifiers > smallestGroup) return ["tooManyQualifiers"];
  return format.wildcards > nextRanked(format, teamCount)
    ? ["tooManyWildcards"]
    : [];
}

export type TeamIssue = "emptyName" | "duplicateName" | "duplicateSeed";

export function checkTeams(teams: readonly Team[]): TeamIssue[] {
  const hasDuplicate = (values: unknown[]) =>
    new Set(values).size < values.length;
  const names = teams.map(team => team.name.trim().toLocaleLowerCase("de"));
  const seeds = teams.flatMap(team => team.seed ?? []);
  const issues: TeamIssue[] = [];
  if (names.includes("")) issues.push("emptyName");
  if (hasDuplicate(names.filter(Boolean))) issues.push("duplicateName");
  if (hasDuplicate(seeds)) issues.push("duplicateSeed");
  return issues;
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** Gesetzte nach Setzplatz, danach die übrigen in geloster Reihenfolge */
export function drawOrder(teams: readonly Team[], rng: Rng): string[] {
  const seeded = teams
    .filter(team => team.seed !== null)
    .toSorted((a, b) => a.seed! - b.seed!);
  const unseeded = shuffle(
    teams.filter(team => team.seed === null),
    rng
  );
  return [...seeded, ...unseeded].map(team => team.id);
}

/**
 * Verteilt im Schlangensystem: A B C D, dann D C B A. Geht es nicht auf,
 * sind die vorderen Gruppen um ein Team größer.
 */
export function assignGroups(
  order: readonly string[],
  groupCount: number
): Group[] {
  const groups: Group[] = Array.from({ length: groupCount }, (_, i) => ({
    id: String.fromCharCode(65 + i),
    teamIds: []
  }));
  for (let start = 0; start < order.length; start += groupCount) {
    const pot = order.slice(start, start + groupCount);
    const reversed = (start / groupCount) % 2 === 1;
    pot.forEach((teamId, i) => {
      groups[reversed ? pot.length - 1 - i : i]!.teamIds.push(teamId);
    });
  }
  return groups;
}

/** Jeder gegen jeden nach dem Rutschverfahren: pro Runde spielt jedes Team einmal */
export function roundRobin<T>(teams: readonly T[]): [T, T][][] {
  const ring: (T | null)[] = [...teams];
  if (ring.length % 2 === 1) ring.push(null);
  const n = ring.length;
  const rounds: [T, T][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: [T, T][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ring[i];
      const b = ring[n - 1 - i];
      if (a != null && b != null) round.push([a, b]);
    }
    rounds.push(round);
    ring.splice(1, 0, ring.pop()!);
  }
  return rounds;
}

type Unnumbered<T> = T extends unknown ? Omit<T, "number"> : never;

function groupMatches(group: Group, legs: 1 | 2): Unnumbered<GroupMatch>[] {
  const single = roundRobin(group.teamIds);
  const rounds =
    legs === 1
      ? single
      : [
          ...single,
          ...single.map(round =>
            round.map(([a, b]): [string, string] => [b, a])
          )
        ];
  return rounds.flatMap((round, r) =>
    round.map(([a, b], i) => ({
      id: `g-${group.id}-${r + 1}-${i + 1}`,
      phase: "group" as const,
      groupId: group.id,
      round: r + 1,
      slots: [
        { kind: "team", teamId: a },
        { kind: "team", teamId: b }
      ] as [Slot, Slot]
    }))
  );
}

/** Alle Teams mit den Gruppenplätzen from bis to, die es wirklich gibt */
function rankSlots(groups: readonly Group[], from: number, to: number) {
  const slots: Extract<Slot, { kind: "rank" }>[] = [];
  for (let rank = from; rank <= to; rank++) {
    for (const group of groups) {
      if (group.teamIds.length >= rank)
        slots.push({ kind: "rank", groupId: group.id, rank });
    }
  }
  return slots;
}

/** Alle Spiele des Schweizer Systems, ab Runde 2 mit Losen statt Teams */
function swissMatches(group: Group, rounds: number): Unnumbered<GroupMatch>[] {
  const pairs = Math.floor(group.teamIds.length / 2);
  // Erste Runde: obere gegen untere Hälfte, so treffen sich Gesetzte noch nicht
  return Array.from({ length: rounds }, (_, r) =>
    Array.from({ length: pairs }, (_unused, i) => {
      const slot = (index: number): Slot =>
        r > 0
          ? { kind: "seat", round: r + 1, index }
          : {
              kind: "team",
              teamId: group.teamIds[index % 2 === 0 ? i : i + pairs]!
            };
      return {
        id: `g-${group.id}-${r + 1}-${i + 1}`,
        phase: "group" as const,
        groupId: group.id,
        round: r + 1,
        slots: [slot(2 * i), slot(2 * i + 1)] as [Slot, Slot]
      };
    })
  ).flat();
}

function knockoutAfterGroups(groups: readonly Group[], format: Format) {
  const { qualifiers, wildcards } = format;
  const placement =
    format.placement === "consolation" ? "third" : format.placement;
  const largest = Math.max(...groups.map(g => g.teamIds.length));
  const best = (from: number, to: number) =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => ({
      kind: "best" as const,
      rank: qualifiers + 1,
      index: from + i
    }));
  const brackets: Bracket[] = [
    buildBracket(
      crossedEntries([
        ...rankSlots(groups, 1, qualifiers),
        ...best(1, wildcards)
      ]),
      1,
      placement
    )
  ];
  let place = groups.length * qualifiers + wildcards + 1;
  let nextRank = qualifiers + 1;

  // Die übrigen Gruppendritten sind über die Gruppen hinweg gereiht
  if (wildcards > 0) {
    const rest = best(
      wildcards + 1,
      rankSlots(groups, nextRank, nextRank).length
    );
    if (placement === "all")
      brackets.push(buildBracket(seededEntries(rest), place, "all"));
    else
      brackets.push({
        matches: [],
        placings: rest.map(slot => ({
          from: place,
          to: place + rest.length - 1,
          slot
        }))
      });
    place += rest.length;
    nextRank++;
  }

  if (placement === "all") {
    for (let rank = nextRank; rank <= largest; rank += qualifiers) {
      const slots = rankSlots(groups, rank, rank + qualifiers - 1);
      brackets.push(buildBracket(crossedEntries(slots), place, "all"));
      place += slots.length;
    }
  } else {
    const placings: Placing[] = [];
    for (let rank = nextRank; rank <= largest; rank++) {
      const slots = rankSlots(groups, rank, rank);
      for (const slot of slots)
        placings.push({ from: place, to: place + slots.length - 1, slot });
      place += slots.length;
    }
    brackets.push({ matches: [], placings });
  }
  return brackets;
}

export function createDraw(
  teams: readonly Team[],
  format: Format,
  rng: Rng
): Draw {
  const issues = checkFormat(format, teams.length);
  if (issues.length > 0) throw new Error(`Invalid format: ${issues.join()}`);

  const order = drawOrder(teams, rng);
  let groups: Group[] = [];
  let brackets: Bracket[] = [];

  if (format.kind === "knockout") {
    const slots = order.map((teamId): Slot => ({ kind: "team", teamId }));
    brackets = [buildBracket(seededEntries(slots), 1, format.placement)];
  } else if (format.kind !== "groupsKnockout") {
    groups = assignGroups(order, 1);
    brackets = [
      {
        matches: [],
        placings: rankSlots(groups, 1, teams.length).map(slot => ({
          from: slot.rank,
          to: slot.rank,
          slot
        }))
      }
    ];
  } else {
    groups = assignGroups(order, format.groupCount);
    brackets = knockoutAfterGroups(groups, format);
  }

  const group = groups
    .flatMap(g =>
      format.kind === "swiss"
        ? swissMatches(g, format.rounds)
        : groupMatches(g, format.legs)
    )
    .toSorted(
      (a, b) => a.round - b.round || a.groupId.localeCompare(b.groupId)
    );
  // Innerhalb einer Runde die wichtigsten Spiele zuletzt, das Finale ganz am Ende
  const knockout: Unnumbered<KnockoutMatch>[] = brackets
    .flatMap(b => b.matches)
    .toSorted(
      (a, b) =>
        a.round - b.round || b.bestPlace - a.bestPlace || a.index - b.index
    );

  return {
    groups,
    matches: [...group, ...knockout].map((match, i) => ({
      ...match,
      number: i + 1
    })),
    placings: brackets
      .flatMap(b => b.placings)
      .toSorted((a, b) => a.from - b.from)
  };
}

/** Tauscht zwei Teams in der Auslosung, z. B. zwischen zwei Gruppen */
export function swapTeams(draw: Draw, first: string, second: string): Draw {
  const swapId = (id: string) =>
    id === first ? second : id === second ? first : id;
  const swapSlot = (slot: Slot): Slot =>
    slot.kind === "team" ? { ...slot, teamId: swapId(slot.teamId) } : slot;
  return {
    groups: draw.groups.map(g => ({ ...g, teamIds: g.teamIds.map(swapId) })),
    matches: draw.matches.map(m => ({
      ...m,
      slots: [swapSlot(m.slots[0]), swapSlot(m.slots[1])]
    })),
    placings: draw.placings.map(p => ({ ...p, slot: swapSlot(p.slot) }))
  };
}
