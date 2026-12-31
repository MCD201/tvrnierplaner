import { useI18n } from "vue-i18n";

import type { Match, PlayMode } from "@/domain/types";
import { matchMode, mustDecide as needsWinner } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

/** Beschreibt eine Spielweise in einem Satz, für Regelblatt und Spielbericht */
export function useModeText() {
  const { t } = useI18n();
  const store = useTournamentStore();

  function describe(mode: PlayMode, mustDecide: boolean): string {
    const parts: string[] = [];
    if (mode.kind === "goals") {
      parts.push(t("rules.goals", { minutes: mode.setMinutes }, mode.sets));
      if (mustDecide) parts.push(t("rules.tieGoals"));
    } else if (mode.kind === "timed") {
      parts.push(t("rules.timed", { minutes: mode.setMinutes }, mode.sets));
      if (mustDecide) parts.push(t("rules.tieTimed"));
    } else if (mode.kind === "fixed") {
      parts.push(t("rules.fixed", { target: mode.setTarget }, mode.sets));
      if (mustDecide)
        parts.push(t("rules.fixedDecider", { target: mode.deciderTarget }));
    } else {
      parts.push(t("rules.bestOf", { target: mode.setTarget }, mode.sets));
      if (mode.sets > 1)
        parts.push(t("rules.bestOfDecider", { target: mode.deciderTarget }));
    }
    return parts.join(", ");
  }

  function modeText(match: Match): string {
    if (!store.current) return "";
    const mode = matchMode(store.current, match);
    return describe(mode, needsWinner(match, mode));
  }

  return { describe, modeText };
}
