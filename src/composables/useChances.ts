import { onScopeDispose, ref, shallowRef, watch, type Ref } from "vue";
import { useI18n } from "vue-i18n";

import {
  computeChances,
  hasChances,
  type Chance,
  type Chances
} from "@/domain/league/chances";
import { useLeagueStore } from "@/stores/league";

/** So lange rechnet die App am Stück, bevor die Oberfläche wieder dran ist */
const SLICE_MS = 12;

/**
 * Wahrscheinlichkeiten für die Play-offs, neu gerechnet nach jeder Änderung.
 * null, solange `isWanted` aus ist oder es nichts zu zeigen gibt.
 */
export function useChances(isWanted: Ref<boolean>) {
  const { t, n } = useI18n();
  const store = useLeagueStore();
  const chances = shallowRef<Chances | null>(null);
  const isComputing = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  watch(
    [() => store.current, isWanted],
    ([league, wanted]) => {
      clearTimeout(timer);
      isComputing.value = false;
      if (!league || !wanted || !hasChances(league)) {
        chances.value = null;
        return;
      }
      // Bis das neue Ergebnis da ist, bleibt das alte stehen
      chances.value ??= new Map();
      isComputing.value = true;
      const work = computeChances(league);
      const proceed = () => {
        const end = performance.now() + SLICE_MS;
        do {
          const step = work.next();
          if (step.done) {
            chances.value = step.value;
            isComputing.value = false;
            return;
          }
        } while (performance.now() < end);
        timer = setTimeout(proceed);
      };
      timer = setTimeout(proceed);
    },
    { immediate: true }
  );
  onScopeDispose(() => clearTimeout(timer));

  /** 0 % und 100 % nur, wenn es rechnerisch feststeht */
  function percent({ value, isCertain }: Chance): string {
    const rounded = Math.round(value * 100);
    if (isCertain || (rounded > 0 && rounded < 100))
      return t("league.chances.percent", { value: n(rounded) });
    return t(rounded === 0 ? "league.chances.low" : "league.chances.high");
  }
  const chanceText = (teamId: string): string => {
    const chance = chances.value?.get(teamId);
    return chance ? percent(chance) : "…";
  };

  return { chances, isComputing, chanceText };
}
