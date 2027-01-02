import { SPORTS } from "../types";
import {
  BackupError,
  isCount,
  isDate,
  isLots,
  isMode,
  isObj,
  isOneOf,
  isResult,
  isStr,
  isTableRules,
  type Obj
} from "../validate";
import { LEAGUE_VERSION, MAX_LEAGUE_TEAMS, type League } from "./types";

const isList = (v: unknown, item: (x: unknown) => boolean): v is Obj[] =>
  Array.isArray(v) && v.every(item);
const isStart = (v: unknown) => isCount(v) && v < 24 * 60;
const isRanges = (v: unknown) =>
  isList(v, r => isObj(r) && isDate(r.from) && isDate(r.to) && r.from <= r.to);
const ids = (items: Obj[]) => new Set(items.map(item => item.id as string));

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

  const isAppointments = (x: unknown) =>
    isObj(x) &&
    Object.entries(x).every(
      ([id, a]) =>
        fixtureIds.has(id) && isObj(a) && isDate(a.date) && isStart(a.start)
    );
  const sides = new Map(
    (fixtures ?? []).map(f => [f.id as string, [f.home, f.away]])
  );

  return (
    isAppointments(appointments) &&
    isAppointments(v.moved) &&
    isObj(v.forfeits) &&
    Object.entries(v.forfeits).every(([id, winner]) =>
      sides.get(id)?.includes(winner)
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
      ([id, r]) => fixtureIds.has(id) && isResult(r, teamIds)
    ) &&
    isLots(v.lots, teamIds)
  );
}

/** Bringt Ligen aus älteren App-Versionen auf den heutigen Stand */
export function upgradeLeague<T extends object>(stored: T): T {
  if ((stored as Obj).schemaVersion !== 1) return stored;
  return {
    ...stored,
    schemaVersion: LEAGUE_VERSION,
    moved: {},
    forfeits: {},
    penalties: [],
    withdrawals: {}
  };
}

export function parseLeague(data: Obj): League {
  const { schemaVersion } = data;
  if (isCount(schemaVersion) && schemaVersion > LEAGUE_VERSION)
    throw new BackupError("newerVersion");
  const league = upgradeLeague(data);
  if (league.schemaVersion !== LEAGUE_VERSION || !isLeague(league))
    throw new BackupError("damaged");
  return league as unknown as League;
}
