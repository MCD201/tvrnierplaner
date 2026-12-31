import { useI18n } from "vue-i18n";

import { tally } from "@/domain/result";
import type { Match, MatchResult, Slot } from "@/domain/types";
import { koStage, type MatchView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

/** Deutsche Bezeichnungen für Teams, Plätze und Spiele des offenen Turniers */
export function useLabels() {
  const { t } = useI18n();
  const store = useTournamentStore();

  const teamName = (teamId: string) => store.teamNames.get(teamId) ?? "?";

  const matchNumber = (matchId: string) =>
    store.current?.draw?.matches.find(m => m.id === matchId)?.number ?? "?";

  function slotName(slot: Slot): string {
    if (slot.kind === "team") return teamName(slot.teamId);
    if (slot.kind === "rank")
      return t("match.slot.rank", { rank: slot.rank, group: slot.groupId });
    return t(`match.slot.${slot.kind}`, { n: matchNumber(slot.matchId) });
  }

  const sideName = ({ match, teamIds }: MatchView, side: 0 | 1) =>
    teamIds[side] ? teamName(teamIds[side]) : slotName(match.slots[side]);

  /** Worum es geht: "Gruppe A", "Halbfinale", "Plätze 5 bis 8" */
  function matchTitle(match: Match): string {
    if (match.phase === "group")
      return store.current?.draw?.groups.length === 1
        ? t("match.round", { n: match.round })
        : t("match.group", { group: match.groupId });
    const stage = koStage(match);
    if (stage) return t(`match.stages.${stage}`);
    if (match.bestPlace === 1) return t("match.stages.r64");
    return match.worstPlace - match.bestPlace === 1
      ? t("match.place", { n: match.bestPlace })
      : t("match.places", { from: match.bestPlace, to: match.worstPlace });
  }

  const setScore = (result: MatchResult) => tally(result.sets).sets.join(":");

  const ballScore = (result: MatchResult) =>
    result.sets.map(set => set.join(":")).join(", ");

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
    sideName,
    matchTitle,
    setScore,
    ballScore,
    matchList,
    duration
  };
}
