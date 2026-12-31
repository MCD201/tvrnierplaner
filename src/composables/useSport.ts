import { computed } from "vue";
import { useI18n } from "vue-i18n";

import type { Criterion } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

/** Wörter und Spalten, die von der Sportart des offenen Turniers abhängen */
export function useSport() {
  const { t } = useI18n();
  const store = useTournamentStore();

  const isGoals = computed(() => store.current?.groupMode.kind === "goals");
  const isSwiss = computed(() => store.current?.format.kind === "swiss");
  const unit = computed(() =>
    !isGoals.value
      ? "balls"
      : store.current?.sport === "basketball"
        ? "baskets"
        : "goals"
  );
  /** "Bälle", "Tore" oder "Körbe" */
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
