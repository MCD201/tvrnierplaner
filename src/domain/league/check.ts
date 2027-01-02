import { dayNumber, isBlocked, isoDate, weekdayOf, weekOf } from "./dates";
import { fitsVenue, forecast } from "./planner";
import { allFixtures, regularEnd } from "./playoffs";
import { needsDate, statusOf } from "./status";
import type { Appointment, Fixture, League, Venue } from "./types";

/** Was fehlt, bevor ein Terminplan erstellt werden kann */
export type LeagueIssue =
  | { kind: "tooFewTeams" | "noSeason" | "badSeason" | "longSeason" | "noRoom" }
  | { kind: "sameName" | "noVenue" | "noHomeTime"; teamIds: string[] };

/** Länger als ein gutes Jahr ist ein Tippfehler in der Jahreszahl */
const MAX_DAYS = 400;

export function leagueIssues(l: League): LeagueIssue[] {
  const issues: LeagueIssue[] = [];
  if (l.teams.length < 2) issues.push({ kind: "tooFewTeams" });
  if (!l.from || !l.to) issues.push({ kind: "noSeason" });
  else if (l.to < l.from) issues.push({ kind: "badSeason" });
  else if (dayNumber(l.to) - dayNumber(l.from) > MAX_DAYS)
    issues.push({ kind: "longSeason" });
  else if (regularEnd(l)! < l.from) issues.push({ kind: "noRoom" });
  const key = (name: string) => name.trim().toLocaleLowerCase("de");
  const names = l.teams.map(team => key(team.name));
  const report = (
    kind: "sameName" | "noVenue" | "noHomeTime",
    applies: (team: League["teams"][number]) => boolean
  ) => {
    const teamIds = l.teams.filter(applies).map(team => team.id);
    if (teamIds.length > 0) issues.push({ kind, teamIds });
  };
  report(
    "sameName",
    team => names.filter(name => name === key(team.name)).length > 1
  );
  report("noVenue", team => !l.venues.some(v => v.id === team.venueId));
  report("noHomeTime", team => team.homeTimes.length === 0);
  return issues;
}

export const PROBLEMS = [
  "noDate",
  "outsideSeason",
  "leagueBlocked",
  "venueBlocked",
  "homeBlocked",
  "awayBlocked",
  "sameDay",
  "wrongOrder",
  "venueFull"
] as const;
export type ProblemKind = (typeof PROBLEMS)[number];
export interface LeagueProblem {
  kind: ProblemKind;
  fixtureId: string;
}

export const venueOf = (l: League, fixture: Fixture): Venue | undefined => {
  const team = l.teams.find(t => t.id === fixture.home);
  return l.venues.find(v => v.id === team?.venueId);
};

/** Prüft einen Termin unabhängig davon, wie er entstanden ist */
export function problemsOf(
  l: League,
  fixture: Fixture,
  { date, start }: Appointment
): ProblemKind[] {
  const problems: ProblemKind[] = [];
  const team = (id: string) => l.teams.find(t => t.id === id)!;
  const venue = venueOf(l, fixture);
  if ((l.from && date < l.from) || (l.to && date > l.to))
    problems.push("outsideSeason");
  if (isBlocked(date, l.blocked)) problems.push("leagueBlocked");
  if (venue && isBlocked(date, venue.blocked)) problems.push("venueBlocked");
  if (isBlocked(date, team(fixture.home).blocked)) problems.push("homeBlocked");
  if (isBlocked(date, team(fixture.away).blocked)) problems.push("awayBlocked");

  const { playoff } = fixture;
  const all = allFixtures(l);
  const sameDate = all.filter(
    f =>
      f.id !== fixture.id &&
      l.appointments[f.id]?.date === date &&
      needsDate(l, f)
  );
  const own = [fixture.home, fixture.away];
  if (sameDate.some(f => own.includes(f.home) || own.includes(f.away)))
    problems.push("sameDay");
  // Spiele eines Duells und die Runden eines Teams folgen aufeinander
  const isWrong = (other: Fixture) => {
    const at = l.appointments[other.id]?.date;
    if (!at || at === date || !playoff || !other.playoff) return false;
    const isSameDuel = other.playoff.duelId === playoff.duelId;
    const isOwn = own.includes(other.home) || own.includes(other.away);
    if (!isOwn || !needsDate(l, other)) return false;
    const isEarlier = isSameDuel
      ? other.playoff.game < playoff.game
      : other.round < fixture.round;
    return isEarlier ? at > date : at < date;
  };
  if (all.some(isWrong)) problems.push("wrongOrder");
  const starts = sameDate
    .filter(f => venue && venueOf(l, f)?.id === venue.id)
    .map(f => l.appointments[f.id]!.start)
    .filter(s => Math.abs(s - start) < l.mode.minutes);
  if (venue && !fitsVenue([...starts, start], l.mode.minutes, venue.fields))
    problems.push("venueFull");
  return problems;
}

/** Erledigte Spiele werden nicht mehr bemängelt */
export function leagueProblems(l: League): LeagueProblem[] {
  return allFixtures(l).flatMap(fixture => {
    if (statusOf(l, fixture).kind !== "open") return [];
    const appointment = l.appointments[fixture.id];
    const kinds: ProblemKind[] = appointment
      ? problemsOf(l, fixture, appointment)
      : ["noDate"];
    return kinds.map(kind => ({ kind, fixtureId: fixture.id }));
  });
}

/** Weniger als zwei freie Tage zwischen zwei Spieltagen */
export const needsRest = (a: number, b: number): boolean => Math.abs(a - b) < 3;

export function isHomeTime(
  l: League,
  fixture: Fixture,
  { date, start }: Appointment
): boolean {
  const weekday = weekdayOf(dayNumber(date));
  return !!l.teams
    .find(t => t.id === fixture.home)
    ?.homeTimes.some(t => t.weekday === weekday && t.start === start);
}

/** Warum ein Spiel keinen Termin hat */
export interface DateSearch {
  /** Heimzeiten im Zeitraum der Saison */
  total: number;
  /** davon durch Liga, Halle oder eines der Teams gesperrt */
  blocked: number;
  /** davon frei von Sperren, aber durch andere Spiele belegt */
  taken: number;
}

export function searchDates(l: League, fixture: Fixture): DateSearch {
  const search: DateSearch = { total: 0, blocked: 0, taken: 0 };
  const home = l.teams.find(t => t.id === fixture.home);
  if (!l.from || !l.to || !home) return search;
  const last = dayNumber((fixture.playoff ? null : regularEnd(l)) ?? l.to);
  for (let day = dayNumber(l.from); day <= last; day++)
    for (const { weekday, start } of home.homeTimes) {
      if (weekday !== weekdayOf(day)) continue;
      search.total++;
      const problems = problemsOf(l, fixture, { date: isoDate(day), start });
      if (problems.some(p => p.endsWith("Blocked"))) search.blocked++;
      else if (problems.length > 0) search.taken++;
    }
  return search;
}

export interface SeasonSummary {
  first: string;
  last: string;
  /** Bespielbare Wochen ohne ein einziges Spiel */
  freeWeeks: number;
  /** Wie oft ein Team zweimal in derselben Woche spielt */
  doubleWeeks: number;
  /** Längste Folge von Heim- oder Auswärtsspielen eines Teams */
  longestRun: number;
}

export function summarizeSeason(l: League): SeasonSummary | null {
  const games = (l.fixtures ?? [])
    .flatMap(f => {
      const at = l.appointments[f.id];
      return at && needsDate(l, f)
        ? [{ ...f, ...at, week: weekOf(dayNumber(at.date)) }]
        : [];
    })
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  if (games.length === 0) return null;
  let doubleWeeks = 0;
  let longestRun = 0;
  for (const { id } of l.teams) {
    const own = games.filter(g => g.home === id || g.away === id);
    let run = 0;
    own.forEach((game, i) => {
      const previous = own[i - 1];
      if (previous?.week === game.week) doubleWeeks++;
      const isSame = previous && (previous.home === id) === (game.home === id);
      run = isSame ? run + 1 : 1;
      longestRun = Math.max(longestRun, run);
    });
  }
  const played = new Set(games.map(g => g.week)).size;
  return {
    first: games[0]!.date,
    last: games.at(-1)!.date,
    freeWeeks: Math.max(0, forecast(l).weeks - played),
    doubleWeeks,
    longestRun
  };
}
