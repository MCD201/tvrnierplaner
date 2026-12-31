import { useI18n } from "vue-i18n";

import { sideScores } from "@/domain/result";
import { formatTime } from "@/domain/time";
import type { Match, MatchResult, PlanEntry, Slot } from "@/domain/types";
import { koStage, matchMode, type MatchView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

/** Deutsche Bezeichnungen für Teams, Plätze und Spiele des offenen Turniers */
export function useLabels() {
  const { t, d } = useI18n();
  const store = useTournamentStore();

  const teamName = (teamId: string) => store.teamNames.get(teamId) ?? "?";

  const matchNumber = (matchId: string) =>
    store.current?.draw?.matches.find(m => m.id === matchId)?.number ?? "?";

  /** "Gruppendritter" oder "Gruppendritte", ab Platz 5 "Gruppenplatz 5" */
  const rankName = (rank: number, plural = false) =>
    t(
      `match.${plural ? "groupRanks" : "groupRank"}.${rank >= 2 && rank <= 4 ? `r${rank}` : "other"}`,
      { n: rank }
    );

  /** Unterscheidet auch Plätze, die sonst gleich heißen, für Auswahllisten */
  function uniqueName(slot: Slot): string {
    const place = store.view?.trace(slot) ?? slot;
    if (place.kind === "seat")
      return t("match.slot.lot", { n: place.index + 1, round: place.round });
    return place.kind === "best"
      ? `${slotName(place)} (${place.index})`
      : slotName(place);
  }

  function slotName(slot: Slot): string {
    if (slot.kind === "team") return teamName(slot.teamId);
    if (slot.kind === "rank")
      return t("match.slot.rank", { rank: slot.rank, group: slot.groupId });
    if (slot.kind === "seat") return t("match.slot.seat");
    if (slot.kind === "best") {
      const places = store.current?.format.wildcards ?? 0;
      return t(slot.index <= places ? "match.slot.best" : "match.slot.rest", {
        rank: rankName(slot.rank)
      });
    }
    return t(`match.slot.${slot.kind}`, { n: matchNumber(slot.matchId) });
  }

  const sideName = ({ match, teamIds }: MatchView, side: 0 | 1) =>
    teamIds[side] ? teamName(teamIds[side]) : placeName(match.slots[side]);

  /**
   * Das Team auf einem Platz, vorher seine Herkunft: "1. Gruppe A". Entfällt
   * ein Spiel, steht hier gleich, wer dadurch weiterkommt.
   */
  function placeName(slot: Slot): string {
    return slotName(store.view?.trace(slot) ?? slot);
  }

  /** "Samstag, 12.06.2027", kurz "Sa., 12.06.", ohne Datum "Spieltag 1" */
  function dayName(day: number, short = false): string {
    const known = store.current?.days[day];
    if (!known) return t("plan.unknownDay", { n: day + 1 });
    if (!known.date) return t("plan.day", { n: day + 1 });
    return d(new Date(`${known.date}T00:00`), {
      weekday: short ? "short" : "long",
      day: "2-digit",
      month: "2-digit",
      ...(short ? {} : { year: "numeric" })
    });
  }

  /** Uhrzeit, bei mehreren Spieltagen mit Tag */
  const dayTime = (day: number, minute: number) =>
    day > 0 || (store.current?.days.length ?? 1) > 1
      ? t("plan.dayTime", { day: dayName(day, true), time: formatTime(minute) })
      : formatTime(minute);

  const entryTime = (entry: PlanEntry) => dayTime(entry.day, entry.start);

  /** Worum es geht: "Gruppe A", "Halbfinale", "Plätze 5 bis 8" */
  function matchTitle(match: Match): string {
    if (match.phase === "group")
      return store.current?.draw?.groups.length === 1
        ? t("match.round", { n: match.round })
        : t("match.group", { group: match.groupId });
    const stage = koStage(match);
    if (stage) return t(`match.stages.${stage}`);
    if (match.bestPlace === 1) return t("match.stages.r64");
    if (
      store.current?.format.placement === "consolation" &&
      match.worstPlace - match.bestPlace > 1
    )
      return t("match.consolation", {
        from: match.bestPlace,
        to: match.worstPlace
      });
    return match.worstPlace - match.bestPlace === 1
      ? t("match.place", { n: match.bestPlace })
      : t("match.places", { from: match.bestPlace, to: match.worstPlace });
  }

  /** Spielstand je Seite: gewonnene Sätze oder Tore */
  function scoresOf(match: Match): [string, string] | undefined {
    const tournament = store.current;
    const result = tournament?.results[match.id];
    return result && sideScores(result.sets, matchMode(tournament, match));
  }

  const setScore = (match: Match) => scoresOf(match)?.join(":") ?? "";

  /** Warum ein Spiel kein eigenes Ergebnis hat, sonst "" */
  const statusText = ({ match, status }: MatchView) =>
    status === "walkover"
      ? t("match.walkover")
      : status !== "void"
        ? ""
        : store.current?.results[match.id]
          ? t("match.ignored")
          : t("match.void");

  /** Punkte der einzelnen Sätze. Bei Toren steht alles schon im Ergebnis. */
  const ballScore = (match: Match, result: MatchResult) =>
    store.current && matchMode(store.current, match).kind !== "goals"
      ? result.sets.map(set => set.join(":")).join(", ")
      : "";

  const matchList = (ids: readonly string[]) =>
    ids.map(id => t("match.number", { n: matchNumber(id) })).join(", ");

  const duration = (minutes: number) =>
    t("summary.hours", {
      hours: Math.floor(minutes / 60),
      minutes: String(minutes % 60).padStart(2, "0")
    });

  return {
    teamName,
    slotName,
    rankName,
    uniqueName,
    placeName,
    sideName,
    dayName,
    dayTime,
    entryTime,
    matchTitle,
    setScore,
    scoresOf,
    statusText,
    ballScore,
    matchList,
    duration
  };
}
