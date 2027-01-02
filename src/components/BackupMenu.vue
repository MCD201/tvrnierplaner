<template>
  <q-btn
    flat
    no-caps
    :icon="icon"
    :label="$q.screen.gt.sm ? label : ''"
    :aria-label="label"
  >
    <q-menu>
      <q-list style="min-width: 260px">
        <q-item v-if="store.backupStatus !== 'none'">
          <q-item-section>
            <q-item-label caption>{{ store.backupName }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item
          v-if="store.backupStatus === 'paused'"
          v-close-popup
          clickable
          @click="backup.resume"
        >
          <q-item-section>{{ t("backup.resume") }}</q-item-section>
        </q-item>
        <q-item
          v-if="backup.automatic"
          v-close-popup
          clickable
          @click="backup.choose"
        >
          <q-item-section>
            {{
              store.backupStatus === "none"
                ? t("backup.choose")
                : t("backup.chooseOther")
            }}
          </q-item-section>
        </q-item>
        <q-item v-close-popup clickable @click="backup.download">
          <q-item-section>{{ t("backup.download") }}</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-btn>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useCompetition } from "@/composables/useCompetition";
import { useBackup } from "@/composables/useBackup";

const { t } = useI18n();
const $q = useQuasar();
const { store } = useCompetition();
const backup = useBackup();

const icon = computed(
  () =>
    ({
      none: "save",
      active: "task_alt",
      paused: "pause_circle",
      failed: "error"
    })[store.backupStatus]
);
const label = computed(() => {
  switch (store.backupStatus) {
    case "active":
      return t("backup.active", { file: store.backupName });
    case "paused":
      return t("backup.paused");
    case "failed":
      return t("backup.failed");
    default:
      return t("backup.menu");
  }
});
</script>
