import { useI18n } from "vue-i18n";

import {
  searchDates,
  venueOf,
  type LeagueProblem
} from "@/domain/league/check";
import { dayNumber, isoDate } from "@/domain/league/dates";
import { allFixtures, type Duel } from "@/domain/league/playoffs";
import { statusOf } from "@/domain/league/status";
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
    const result = league && statusOf(league, fixture).result;
    return result ? sideScores(result.sets, league.mode).join(":") : "";
  }
  /** Punkte der einzelnen Sätze */
  function setsOf(fixture: Fixture): string {
    const league = store.current;
    const status = league && statusOf(league, fixture);
    return status?.kind === "played" && league?.mode.kind !== "goals"
      ? status.result.sets.map(set => set.join(":")).join(", ")
      : "";
  }
  /** "kampflos" oder "entfällt" */
  function noteOf(fixture: Fixture): string {
    const kind = store.current && statusOf(store.current, fixture).kind;
    return kind === "forfeit" || kind === "void"
      ? t(`league.status.${kind}`)
      : "";
  }
  const momentName = ({ date, start }: Appointment) =>
    `${longDate(date)}, ${formatTime(start)}`;
  /** Hinweis auf den ursprünglichen Termin */
  function movedNote(fixture: Fixture): string {
    const old = store.current?.moved[fixture.id];
    return old ? t("league.status.moved", { date: momentName(old) }) : "";
  }

  /** Zeilen für unter die Tabelle. Ausschnitte rechnen ohne Abzüge. */
  function penaltyNote(ignored = false): string {
    const penalties = store.current?.penalties ?? [];
    if (penalties.length === 0) return "";
    if (ignored) return t("league.penalty.ignored");
    return penalties
      .map(({ teamId, points, reason }) =>
        t("league.penalty.note", {
          team: teamName(teamId),
          points: t("league.penalty.count", points),
          reason
        })
      )
      .join("\n");
  }

  function problemText({ kind, fixtureId }: LeagueProblem): string {
    const league = store.current;
    const fixture = league && allFixtures(league).find(f => f.id === fixtureId);
    if (kind !== "noDate" || !league || !fixture)
      return t(`league.problem.${kind}`);
    if (fixture.playoff) return t("league.problem.noPlayoffDate");
    const search = searchDates(league, fixture);
    return search.blocked + search.taken < search.total
      ? t("league.problem.noDateFree")
      : t("league.problem.noDate", { ...search });
  }

  function problemLine(problem: LeagueProblem): string {
    const fixture =
      store.current &&
      allFixtures(store.current).find(f => f.id === problem.fixtureId);
    return fixture
      ? t("league.problem.of", {
          n: fixture.number,
          home: teamName(fixture.home),
          away: teamName(fixture.away),
          text: problemText(problem)
        })
      : "";
  }

  /** 0 ist das Finale, 1 das Halbfinale */
  const playoffRoundName = (beforeFinal: number) =>
    t(`league.playoffs.rounds.${beforeFinal}`);
  const beforeFinal = (duelId: string) =>
    (store.current?.playoffs?.formats.length ?? 1) - 1 - Number(duelId[1]);

  /** "Spieltag 3" oder "Halbfinale" */
  const roundName = (fixture: Fixture) =>
    fixture.playoff
      ? playoffRoundName(beforeFinal(fixture.playoff.duelId))
      : t("league.schedule.round", { n: fixture.round });
  /** "Rückspiel" oder "3. Spiel, falls nötig", sonst leer */
  function gameName({ playoff }: Fixture): string {
    if (!playoff || playoff.format === "single") return "";
    if (playoff.format === "twoLegs")
      return t(
        `league.playoffs.leg.${playoff.game === 1 ? "first" : "second"}`
      );
    const name = t("league.playoffs.game", { n: playoff.game });
    return playoff.conditional && !playoff.cancelled
      ? t("league.playoffs.ifNeeded", { game: name })
      : name;
  }
  const seedOf = (teamId: string) =>
    (store.current?.playoffs?.seeds?.indexOf(teamId) ?? -1) + 1;
  /** Woher ein noch offener Platz besetzt wird */
  const feederName = (duel: Duel, side: 0 | 1) =>
    t(`league.playoffs.winnerOf.${beforeFinal(duel.id) + 1}`, {
      n: Number(duel.id.split(".")[1]) * 2 + side + 1
    });
  /** Stand eines Duells, leer bei einem einzelnen Spiel */
  const duelScore = ({ format, games, score }: Duel) =>
    format !== "single" &&
    games.some(g => store.current && statusOf(store.current, g).result)
      ? score.join(":")
      : "";
  function duelScoreUnit({ format }: Duel): string {
    if (format !== "twoLegs") return t("league.playoffs.unit.wins");
    return store.current?.mode.kind === "goals"
      ? t("league.playoffs.unit.total")
      : t("league.playoffs.unit.points");
  }

  return {
    problemLine,
    playoffRoundName,
    roundName,
    gameName,
    seedOf,
    feederName,
    duelScore,
    duelScoreUnit,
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
    noteOf,
    momentName,
    movedNote,
    penaltyNote,
    problemText
  };
}
