import { computed } from "vue";
import { useI18n } from "vue-i18n";

import type { Criterion } from "@/domain/types";
import { useCompetition } from "@/composables/useCompetition";

/** Wörter und Spalten, die von der Sportart des offenen Wettbewerbs abhängen */
export function useSport() {
  const { t } = useI18n();
  const { sport, mode, isSwiss } = useCompetition();

  const isGoals = computed(() => mode.value?.kind === "goals");
  const unit = computed(() => {
    if (!isGoals.value) return "balls";
    if (sport.value === "basketball") return "baskets";
    // Mannschaftskämpfe einer Liga zählen gewonnene Einzelspiele
    return sport.value === "badminton" || sport.value === "tableTennis"
      ? "games"
      : "goals";
  });
  /** "Bälle", "Tore", "Körbe" oder "Einzel" */
  const unitName = computed(() => t(`sports.units.${unit.value}`));

  function criterionName(criterion: Criterion): string {
    return criterion === "ballDiff" ||
      criterion === "ballRatio" ||
      criterion === "ballsWon"
      ? t(`sports.criteria.${unit.value}.${criterion}`)
      : t(`format.criteria.${criterion}`);
  }

  return { isGoals, isSwiss, unitName, criterionName };
}
