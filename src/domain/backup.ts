import { MAX_TEAMS } from "./draw";
import {
  CRITERIA,
  KO_STAGES,
  PLACEMENTS,
  SCHEMA_VERSION,
  SPORTS,
  WITHDRAWALS,
  type Draw,
  type Match,
  type PlayMode,
  type Slot,
  type Tournament
} from "./types";
import { upgrade } from "./upgrade";

/** Kennung, an der eine Sicherungsdatei erkannt wird */
const FILE_TYPE = "tvrnierplaner";

export type BackupProblem = "notABackup" | "newerVersion" | "damaged";

export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem);
    this.name = "BackupError";
  }
}

export function serializeBackup(tournament: Tournament): string {
  return `${JSON.stringify({ type: FILE_TYPE, tournament }, null, 2)}\n`;
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isCount = (v: unknown, min = 0): v is number =>
  Number.isInteger(v) && (v as number) >= min;
const isPair = (v: unknown, item: (x: unknown) => boolean) =>
  Array.isArray(v) && v.length === 2 && v.every(item);
const isOneOf = (v: unknown, options: readonly unknown[]) =>
  options.includes(v);

function isMode(v: unknown): v is PlayMode {
  return (
    isObj(v) &&
    isOneOf(v.kind, ["timed", "fixed", "bestOf", "goals"]) &&
    typeof v.draws === "boolean" &&
    isCount(v.sets, 1) &&
    isCount(v.setMinutes, 1) &&
    isCount(v.setTarget, 1) &&
    isCount(v.deciderTarget, 1) &&
    isCount(v.minutes, 1)
  );
}

const isRange = (v: unknown): v is Obj =>
  isObj(v) && isCount(v.from) && isCount(v.to) && v.to > v.from;

const isDay = (v: unknown) =>
  isRange(v) &&
  (v.date === null || (isStr(v.date) && /^\d{4}-\d\d-\d\d$/.test(v.date))) &&
  Array.isArray(v.breaks) &&
  v.breaks.every(isRange);

/** Plätze, die erst ein Vergleich oder ein Los besetzt */
const isLooseSlot = (v: Obj) =>
  v.kind === "best"
    ? isCount(v.rank, 1) && isCount(v.index, 1)
    : v.kind === "seat" && isCount(v.round, 2) && isCount(v.index);

/** Verweise auf Teams, Gruppen und Spiele, die es in der Auslosung gibt */
function isKnownSlot(v: unknown, draw: Draw, teamIds: ReadonlySet<string>) {
  if (!isObj(v)) return false;
  if (v.kind === "team") return isStr(v.teamId) && teamIds.has(v.teamId);
  if (v.kind === "rank")
    return isCount(v.rank, 1) && draw.groups.some(g => g.id === v.groupId);
  if (isLooseSlot(v)) return true;
  return (
    isOneOf(v.kind, ["winner", "loser"]) &&
    draw.matches.some(m => m.phase === "knockout" && m.id === v.matchId)
  );
}

function isPlan(v: unknown, draw: Draw, teamIds: ReadonlySet<string>) {
  if (!isObj(v) || !isObj(v.entries)) return false;
  const matchIds = new Set(draw.matches.map(m => m.id));
  return (
    typeof v.edited === "boolean" &&
    Object.entries(v.entries).every(
      ([id, e]) =>
        matchIds.has(id) &&
        isObj(e) &&
        isCount(e.day) &&
        isCount(e.start) &&
        isCount(e.minutes, 1) &&
        isCount(e.court, 1) &&
        (e.referee === null || isKnownSlot(e.referee, draw, teamIds))
    )
  );
}

function isDraw(v: unknown, teamIds: ReadonlySet<string>): v is Draw {
  if (!isObj(v)) return false;
  const { groups, matches, placings } = v;
  if (
    !Array.isArray(groups) ||
    !Array.isArray(matches) ||
    !Array.isArray(placings)
  )
    return false;

  const groupIds = new Set<unknown>();
  for (const g of groups) {
    if (!isObj(g) || !isStr(g.id) || !Array.isArray(g.teamIds)) return false;
    if (!g.teamIds.every(id => teamIds.has(id))) return false;
    groupIds.add(g.id);
  }

  // Verweise dürfen nur auf frühere Spiele zeigen, sonst wären Kreise möglich.
  const earlier = new Set<string>();
  const isSlot = (s: unknown): s is Slot => {
    if (!isObj(s)) return false;
    if (s.kind === "team") return isStr(s.teamId) && teamIds.has(s.teamId);
    if (s.kind === "rank") return groupIds.has(s.groupId) && isCount(s.rank, 1);
    if (isLooseSlot(s)) return true;
    return (
      isOneOf(s.kind, ["winner", "loser"]) &&
      isStr(s.matchId) &&
      earlier.has(s.matchId)
    );
  };
  for (const m of matches as unknown[]) {
    if (!isObj(m) || !isStr(m.id) || earlier.has(m.id)) return false;
    if (!isCount(m.number, 1) || !isCount(m.round, 1)) return false;
    if (!isPair(m.slots, isSlot)) return false;
    const ok =
      m.phase === "group"
        ? groupIds.has(m.groupId)
        : m.phase === "knockout" &&
          isCount(m.bestPlace, 1) &&
          isCount(m.worstPlace, 1) &&
          isCount(m.size, 2) &&
          isCount(m.index);
    if (!ok) return false;
    earlier.add((m as unknown as Match).id);
  }
  return placings.every(
    p => isObj(p) && isCount(p.from, 1) && isCount(p.to, 1) && isSlot(p.slot)
  );
}

function isTournament(v: Obj): boolean {
  const { teams, format, tableRules, stageModes, results, lots, draw } = v;
  if (![v.id, v.name, v.createdAt, v.updatedAt].every(isStr)) return false;
  if (!isOneOf(v.sport, SPORTS) || !isCount(v.courts, 1)) return false;
  const { days, planning, notice } = v;
  if (!Array.isArray(days) || days.length === 0 || !days.every(isDay))
    return false;
  if (
    !isObj(planning) ||
    !isCount(planning.minRest) ||
    typeof planning.finalAlone !== "boolean" ||
    !isCount(planning.knockoutDay)
  )
    return false;
  if (
    !isObj(notice) ||
    !isCount(notice.revision) ||
    !isStr(notice.printedAt) ||
    !isStr(notice.content)
  )
    return false;

  if (!Array.isArray(teams) || teams.length > MAX_TEAMS) return false;
  const teamIds = new Set<string>();
  for (const team of teams) {
    if (!isObj(team) || !isStr(team.id) || !isStr(team.name)) return false;
    if (team.seed !== null && !isCount(team.seed, 1)) return false;
    teamIds.add(team.id);
  }
  if (teamIds.size !== teams.length) return false;

  if (
    !isObj(format) ||
    !isOneOf(format.kind, [
      "roundRobin",
      "groupsKnockout",
      "knockout",
      "swiss"
    ]) ||
    !isOneOf(format.legs, [1, 2]) ||
    !isCount(format.groupCount, 2) ||
    !isCount(format.qualifiers, 1) ||
    !isCount(format.wildcards) ||
    !isCount(format.rounds, 1) ||
    !isOneOf(format.placement, PLACEMENTS)
  )
    return false;

  if (!isMode(v.groupMode) || !isMode(v.knockoutMode)) return false;
  if (
    !isObj(stageModes) ||
    !Object.entries(stageModes).every(
      ([stage, mode]) => isOneOf(stage, KO_STAGES) && isMode(mode)
    )
  )
    return false;

  if (
    !isObj(tableRules) ||
    !(
      [
        "setWin",
        "setDraw",
        "winClear",
        "winNarrow",
        "lossNarrow",
        "lossClear"
      ] as const
    ).every(key => Number.isFinite(tableRules[key])) ||
    !Array.isArray(tableRules.order) ||
    !tableRules.order.every(c => isOneOf(c, CRITERIA))
  )
    return false;

  if (draw !== null && !isDraw(draw, teamIds)) return false;
  if (v.plan !== null && !(draw && isPlan(v.plan, draw, teamIds))) return false;
  const matchIds = new Set(draw?.matches.map(m => m.id));

  if (!isObj(results) || !isObj(lots)) return false;
  const { matchModes, withdrawals, pairings } = v;
  if (
    !isObj(pairings) ||
    !Object.entries(pairings).every(
      ([round, seats]) =>
        /^\d+$/.test(round) &&
        Array.isArray(seats) &&
        seats.every(id => id === null || (isStr(id) && teamIds.has(id)))
    ) ||
    !isObj(matchModes) ||
    !Object.entries(matchModes).every(
      ([id, mode]) => matchIds.has(id) && isMode(mode)
    ) ||
    !isObj(withdrawals) ||
    !Object.entries(withdrawals).every(
      ([id, kind]) => teamIds.has(id) && isOneOf(kind, WITHDRAWALS)
    )
  )
    return false;
  const resultsOk = Object.entries(results).every(
    ([id, r]) =>
      matchIds.has(id) &&
      isObj(r) &&
      isPair(r.teamIds, x => isStr(x) && teamIds.has(x)) &&
      (r.enteredAt === null || isStr(r.enteredAt)) &&
      Array.isArray(r.sets) &&
      r.sets.every(set => isPair(set, n => isCount(n)))
  );
  const lotsOk = Object.values(lots).every(
    lot => Array.isArray(lot) && lot.every(id => isStr(id) && teamIds.has(id))
  );
  return resultsOk && lotsOk;
}

/** Liest eine Sicherungsdatei und lehnt alles ab, was die App nicht versteht */
export function parseBackup(text: string): Tournament {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError("notABackup");
  }
  if (!isObj(data) || data.type !== FILE_TYPE || !isObj(data.tournament))
    throw new BackupError("notABackup");

  const { schemaVersion } = data.tournament;
  if (isCount(schemaVersion) && schemaVersion > SCHEMA_VERSION)
    throw new BackupError("newerVersion");
  const tournament = upgrade(data.tournament);
  if (tournament.schemaVersion !== SCHEMA_VERSION || !isTournament(tournament))
    throw new BackupError("damaged");
  return tournament as unknown as Tournament;
}
