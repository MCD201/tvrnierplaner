<template>
  <router-view />
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { watch } from "vue";
import { useI18n } from "vue-i18n";

import {
  offlineReady,
  switchVersion,
  waitingVersion
} from "@/services/app-update";

const $q = useQuasar();
const { t } = useI18n();

watch(
  offlineReady,
  ready => {
    if (ready) $q.notify({ type: "positive", message: t("app.offlineReady") });
  },
  { immediate: true }
);

watch(
  waitingVersion,
  version => {
    if (!version) return;
    $q.notify({
      message: t("app.newVersion"),
      color: "grey-9",
      timeout: 0,
      actions: [
        { label: t("app.later"), color: "white", noCaps: true },
        {
          label: t("app.update"),
          color: "white",
          noCaps: true,
          handler: switchVersion
        }
      ]
    });
  },
  { immediate: true }
);
</script>
