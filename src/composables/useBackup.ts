import { useQuasar } from "quasar";
import { useI18n } from "vue-i18n";

import { serializeBackup } from "@/domain/backup";
import {
  backupFileName,
  canWriteFiles,
  downloadFile
} from "@/services/backup-file";
import { useTournamentStore } from "@/stores/tournament";

export function useBackup() {
  const $q = useQuasar();
  const { t } = useI18n();
  const store = useTournamentStore();
  const automatic = canWriteFiles();

  async function attempt(action: () => Promise<void>) {
    try {
      await action();
    } catch {
      $q.notify({ type: "negative", message: t("backup.error") });
    }
  }

  function download() {
    const tournament = store.current;
    if (tournament)
      downloadFile(
        backupFileName(tournament.name),
        serializeBackup(tournament)
      );
  }

  return {
    /** Ob der Browser die Datei nach jeder Eingabe selbst schreiben kann */
    automatic,
    choose: () => attempt(() => store.chooseBackup(t("backup.fileType"))),
    resume: () => attempt(store.resumeBackup),
    download
  };
}
