import { useI18n } from "vue-i18n";

import { useConfirm } from "@/composables/useConfirm";
import { useLabels } from "@/composables/useLabels";
import type { Tournament } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

/**
 * Übernimmt eine Änderung, fragt aber vorher nach, wenn dadurch in bereits
 * gespielten Spielen andere Teams antreten müssten.
 */
export function useGuardedChange() {
  const { t } = useI18n();
  const store = useTournamentStore();
  const confirm = useConfirm();
  const { matchList } = useLabels();

  return async (apply: (draft: Tournament) => void): Promise<boolean> => {
    const conflicts = store.newConflicts(apply);
    if (
      conflicts.length > 0 &&
      !(await confirm(
        t("result.correctionTitle"),
        t("result.correctionText", { list: matchList(conflicts) }),
        t("result.correctionOk")
      ))
    )
      return false;
    store.change(apply);
    return true;
  };
}
