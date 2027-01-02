<template>
  <q-card flat bordered>
    <q-card-section class="column items-center q-pa-xl">
      <div class="q-mb-md text-grey-8">{{ t("league.needsPlan") }}</div>
      <q-btn
        unelevated
        no-caps
        color="primary"
        :to="`/liga/${store.current?.id}/terminplan`"
        :label="t('league.toPlan')"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

import { useLeagueStore } from "@/stores/league";

const { t } = useI18n();
const store = useLeagueStore();
</script>
