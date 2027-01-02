import { SPORTS } from "../types";
import {
  BackupError,
  isCount,
  isDate,
  isLots,
  isMode,
  isObj,
  isOneOf,
  isPair,
  isResult,
  isStr,
  isTableRules,
  type Obj
} from "../validate";
import { hasStaleResults } from "./playoff-plan";
import {
  LEAGUE_VERSION,
  MAX_LEAGUE_TEAMS,
  PLAYOFF_FORMATS,
  type League
} from "./types";

const isList = (v: unknown, item: (x: unknown) => boolean): v is Obj[] =>
  Array.isArray(v) && v.every(item);
const isStart = (v: unknown) => isCount(v) && v < 24 * 60;
const isRanges = (v: unknown) =>
  isList(v, r => isObj(r) && isDate(r.from) && isDate(r.to) && r.from <= r.to);
const ids = (items: Obj[]) => new Set(items.map(item => item.id as string));

const PLAYOFF_ID = /^p\d\.\d\.\d$/;

function isPlayoffs(v: unknown, teamIds: ReadonlySet<string>): boolean {
  if (v === null) return true;
  if (!isObj(v) || !isOneOf(v.size, [2, 4, 8])) return false;
  const { seeds, formats, deciders } = v;
  const isSeeds =
    Array.isArray(seeds) &&
    seeds.length === v.size &&
    new Set(seeds).size === seeds.length &&
    seeds.every(id => teamIds.has(id));
  return (
    (seeds === null || isSeeds) &&
    Array.isArray(formats) &&
    formats.length === Math.log2(v.size as number) &&
    formats.every(format => isOneOf(format, PLAYOFF_FORMATS)) &&
    isObj(deciders) &&
    Object.values(deciders).every(score => isPair(score, x => isCount(x)))
  );
}

function isLeague(v: Obj): boolean {
  const { venues, teams, fixtures, appointments, results, notice } = v;
  if (![v.id, v.name, v.createdAt, v.updatedAt].every(isStr)) return false;
  if (!isOneOf(v.sport, SPORTS) || !isOneOf(v.legs, [1, 2])) return false;
  if (![v.from, v.to].every(date => date === null || isDate(date)))
    return false;
  if (!isRanges(v.blocked) || !isMode(v.mode) || !isTableRules(v.tableRules))
    return false;
  if (
    !isObj(notice) ||
    !isCount(notice.revision) ||
    !isStr(notice.printedAt) ||
    !isStr(notice.content)
  )
    return false;

  const isVenue = (x: unknown) =>
    isObj(x) &&
    [x.id, x.name, x.address].every(isStr) &&
    isCount(x.fields, 1) &&
    isRanges(x.blocked);
  if (!isList(venues, isVenue)) return false;
  const venueIds = ids(venues);

  const isTeam = (x: unknown) =>
    isObj(x) &&
    isStr(x.id) &&
    isStr(x.name) &&
    (x.venueId === null || venueIds.has(x.venueId as string)) &&
    isRanges(x.blocked) &&
    isList(
      x.homeTimes,
      h => isObj(h) && isCount(h.weekday) && h.weekday < 7 && isStart(h.start)
    );
  if (!isList(teams, isTeam) || teams.length > MAX_LEAGUE_TEAMS) return false;
  const teamIds = ids(teams);
  if (teamIds.size !== teams.length || venueIds.size !== venues.length)
    return false;

  const isTeamId = (id: unknown) => isStr(id) && teamIds.has(id);
  const isFixture = (x: unknown) =>
    isObj(x) &&
    isStr(x.id) &&
    isCount(x.number, 1) &&
    isCount(x.round, 1) &&
    isTeamId(x.home) &&
    isTeamId(x.away) &&
    x.home !== x.away;
  if (fixtures !== null && !isList(fixtures, isFixture)) return false;
  const fixtureIds = ids(fixtures ?? []);
  if (fixtureIds.size !== (fixtures ?? []).length) return false;
  if (!isPlayoffs(v.playoffs, teamIds)) return false;
  // Ob Ergebnisse der Play-offs zu den Paarungen passen, prüft parseLeague
  const isKnown = (id: string) =>
    fixtureIds.has(id) || (v.playoffs !== null && PLAYOFF_ID.test(id));

  const isAppointments = (x: unknown) =>
    isObj(x) &&
    Object.entries(x).every(
      ([id, a]) => isKnown(id) && isObj(a) && isDate(a.date) && isStart(a.start)
    );
  const sides = new Map(
    (fixtures ?? []).map(f => [f.id as string, [f.home, f.away]])
  );

  return (
    isAppointments(appointments) &&
    isAppointments(v.moved) &&
    isObj(v.forfeits) &&
    Object.entries(v.forfeits).every(([id, winner]) =>
      fixtureIds.has(id)
        ? sides.get(id)!.includes(winner)
        : isKnown(id) && isTeamId(winner)
    ) &&
    isList(
      v.penalties,
      p =>
        isObj(p) &&
        isStr(p.id) &&
        isTeamId(p.teamId) &&
        isCount(p.points, 1) &&
        isStr(p.reason)
    ) &&
    isObj(v.withdrawals) &&
    Object.entries(v.withdrawals).every(
      ([id, kind]) => teamIds.has(id) && isOneOf(kind, ["void", "lost"])
    ) &&
    isObj(results) &&
    Object.entries(results).every(
      ([id, r]) => isKnown(id) && isResult(r, teamIds)
    ) &&
    isLots(v.lots, teamIds)
  );
}

/** Bringt Ligen aus älteren App-Versionen auf den heutigen Stand */
export function upgradeLeague<T extends object>(stored: T): T {
  const { schemaVersion } = stored as Obj;
  if (schemaVersion !== 1 && schemaVersion !== 2) return stored;
  return {
    // Seit Version 2
    moved: {},
    forfeits: {},
    penalties: [],
    withdrawals: {},
    ...stored,
    // Seit Version 3
    playoffs: null,
    schemaVersion: LEAGUE_VERSION
  };
}

export function parseLeague(data: Obj): League {
  const { schemaVersion } = data;
  if (isCount(schemaVersion) && schemaVersion > LEAGUE_VERSION)
    throw new BackupError("newerVersion");
  const league = upgradeLeague(data);
  if (league.schemaVersion !== LEAGUE_VERSION || !isLeague(league))
    throw new BackupError("damaged");
  if (hasStaleResults(league as unknown as League))
    throw new BackupError("damaged");
  return league as unknown as League;
}
