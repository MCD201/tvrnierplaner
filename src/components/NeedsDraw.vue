<template>
  <q-card flat bordered>
    <q-card-section class="column items-center q-pa-xl">
      <div class="q-mb-md text-grey-8">{{ t("tournament.needsDraw") }}</div>
      <q-btn
        unelevated
        no-caps
        color="primary"
        :to="`/turnier/${store.current?.id}/form`"
        :label="t('tournament.toDraw')"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

import { useTournamentStore } from "@/stores/tournament";

const { t } = useI18n();
const store = useTournamentStore();
</script>
