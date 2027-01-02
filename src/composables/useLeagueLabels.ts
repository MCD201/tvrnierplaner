import { useI18n } from "vue-i18n";

import {
  searchDates,
  venueOf,
  type LeagueProblem
} from "@/domain/league/check";
import { dayNumber, isoDate } from "@/domain/league/dates";
import type { Appointment, DateRange, Fixture } from "@/domain/league/types";
import { sideScores } from "@/domain/result";
import { formatTime } from "@/domain/time";
import { useLeagueStore } from "@/stores/league";

/** Ein Montag, von dem aus die Wochentage benannt werden */
const MONDAY = dayNumber("2024-01-01");

/** Deutsche Bezeichnungen für Termine, Spiele und Hinweise der offenen Liga */
export function useLeagueLabels() {
  const { t, d } = useI18n();
  const store = useLeagueStore();

  const teamName = (teamId: string) => store.teamNames.get(teamId) ?? "?";
  const teamList = (teamIds: readonly string[]) =>
    teamIds.map(teamName).join(", ");

  const asDate = (date: string) => new Date(`${date}T00:00`);
  /** "12.06.2027" */
  const dateName = (date: string) =>
    d(asDate(date), { day: "2-digit", month: "2-digit", year: "numeric" });
  /** "Sa., 12.06.2027" */
  const longDate = (date: string) =>
    d(asDate(date), {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  const weekdayName = (weekday: number, short = false) =>
    d(asDate(isoDate(MONDAY + weekday)), { weekday: short ? "short" : "long" });
  const rangeName = ({ from, to }: DateRange) =>
    from === to
      ? dateName(from)
      : t("league.blocked.range", { from: dateName(from), to: dateName(to) });

  const appointmentOf = (fixture: Fixture): Appointment | undefined =>
    store.current?.appointments[fixture.id];
  const timeName = (fixture: Fixture) => {
    const at = appointmentOf(fixture);
    return at ? formatTime(at.start) : "";
  };
  const venueName = (fixture: Fixture) =>
    (store.current && venueOf(store.current, fixture)?.name) ?? "";

  function scoreOf(fixture: Fixture): string {
    const league = store.current;
    const result = league?.results[fixture.id];
    return result ? sideScores(result.sets, league.mode).join(":") : "";
  }
  /** Punkte der einzelnen Sätze */
  function setsOf(fixture: Fixture): string {
    const league = store.current;
    const result = league?.results[fixture.id];
    return result && league.mode.kind !== "goals"
      ? result.sets.map(set => set.join(":")).join(", ")
      : "";
  }

  function problemText({ kind, fixtureId }: LeagueProblem): string {
    const league = store.current;
    const fixture = league?.fixtures?.find(f => f.id === fixtureId);
    if (kind !== "noDate" || !league || !fixture)
      return t(`league.problem.${kind}`);
    const search = searchDates(league, fixture);
    return search.blocked + search.taken < search.total
      ? t("league.problem.noDateFree")
      : t("league.problem.noDate", { ...search });
  }

  return {
    teamName,
    teamList,
    dateName,
    longDate,
    weekdayName,
    rangeName,
    appointmentOf,
    timeName,
    venueName,
    scoreOf,
    setsOf,
    problemText
  };
}
