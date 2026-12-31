<template>
  <q-banner
    v-if="tournament?.plan && hasOpen"
    rounded
    :class="delay > 0 ? 'bg-amber-2' : 'bg-white bordered'"
  >
    <div v-if="delay > 0" class="text-weight-medium">
      {{ t("live.delay", { n: delay, courts: lateCourts }) }}
    </div>
    <div v-else>{{ time === null ? t("live.idle") : t("live.onTime") }}</div>
    <div v-if="forecast" class="numbers">
      {{ t("live.forecast", forecast) }}
    </div>
    <template #action>
      <q-btn
        no-caps
        color="primary"
        icon="update"
        :unelevated="delay > 0"
        :outline="delay === 0"
        :label="t('live.adjust')"
        @click="adjusting = true"
      />
    </template>
    <AdjustDialog v-model="adjusting" :suggested="delay" :time="time" />
  </q-banner>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import AdjustDialog from "@/components/AdjustDialog.vue";
import { useLabels } from "@/composables/useLabels";
import { useNow } from "@/composables/useNow";
import { courtStates, openMatches, planTime, shiftPlan } from "@/domain/live";
import { summarizePlan } from "@/domain/plan";
import { useTournamentStore } from "@/stores/tournament";

/** Verzug und voraussichtliches Ende, mit dem Weg zum Anpassen des Plans */
const { t } = useI18n();
const store = useTournamentStore();
const { dayTime } = useLabels();
const now = useNow();
const adjusting = ref(false);

const tournament = computed(() => store.current);
const hasOpen = computed(
  () => !!tournament.value && openMatches(tournament.value).length > 0
);
const time = computed(() =>
  tournament.value ? planTime(tournament.value, now.value) : null
);
const states = computed(() =>
  tournament.value?.plan ? courtStates(tournament.value, now.value) : []
);
/** Unter fünf Minuten lohnt keine Meldung */
const late = computed(() => states.value.filter(s => s.delay >= 5));
const delay = computed(() => Math.max(0, ...late.value.map(s => s.delay)));
const lateCourts = computed(() =>
  late.value.map(s => t("plan.court", { n: s.court })).join(", ")
);

const forecast = computed(() => {
  if (delay.value === 0) return null;
  const planned = summarizePlan(tournament.value!)?.last;
  const byCourt = new Map(late.value.map(s => [s.court, s.delay]));
  const expected = summarizePlan(
    store.preview(draft => shiftPlan(draft, c => byCourt.get(c) ?? 0))
  )?.last;
  if (!planned || !expected) return null;
  return {
    planned: dayTime(planned.day, planned.minute),
    expected: dayTime(expected.day, expected.minute)
  };
});
</script>

<style scoped>
.bordered {
  border: 1px solid rgb(0 0 0 / 12%);
}
</style>
