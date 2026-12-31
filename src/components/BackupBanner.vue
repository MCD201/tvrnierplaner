<template>
  <q-banner
    v-if="store.saveFailed"
    rounded
    class="bg-negative text-white"
    role="alert"
  >
    {{ t("app.saveFailed") }}
    <template #action>
      <q-btn
        flat
        no-caps
        :label="t('backup.download')"
        @click="backup.download"
      />
    </template>
  </q-banner>
  <q-banner v-else-if="message" rounded class="bg-amber-2">
    <template #avatar><q-icon name="save" color="accent" /></template>
    {{ message }}
    <template #action>
      <q-btn
        v-if="store.backupStatus === 'paused'"
        unelevated
        no-caps
        color="primary"
        :label="t('backup.resume')"
        @click="backup.resume"
      />
      <q-btn
        v-else-if="backup.automatic"
        unelevated
        no-caps
        color="primary"
        :label="
          store.backupStatus === 'none'
            ? t('backup.choose')
            : t('backup.chooseOther')
        "
        @click="backup.choose"
      />
      <q-btn
        v-else
        unelevated
        no-caps
        color="primary"
        :label="t('backup.download')"
        @click="backup.download"
      />
    </template>
  </q-banner>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useBackup } from "@/composables/useBackup";
import { useTournamentStore } from "@/stores/tournament";

/** Erinnert ab der Auslosung an die Sicherungsdatei */
const { t } = useI18n();
const store = useTournamentStore();
const backup = useBackup();

const message = computed(() => {
  const file = store.backupName;
  if (store.backupStatus === "paused") return t("backup.pausedText", { file });
  if (store.backupStatus === "failed") return t("backup.failedText", { file });
  if (store.backupStatus === "active" || !store.current?.draw) return "";
  return backup.automatic ? t("backup.noneText") : t("backup.noneTextDownload");
});
</script>
