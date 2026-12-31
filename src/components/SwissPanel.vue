<template>
  <q-banner
    v-if="state"
    rounded
    :class="state.next ? 'bg-amber-2' : 'bg-blue-1'"
  >
    <div class="text-weight-medium">
      {{ t("swiss.round", { n: state.current, total: state.rounds }) }}
    </div>
    <div>{{ text }}</div>
    <div v-if="byes">{{ t("swiss.bye", { teams: byes }) }}</div>
    <template #action>
      <q-btn
        v-if="state.canRedraw"
        flat
        no-caps
        color="primary"
        icon="casino"
        :label="t('swiss.redraw', { n: state.current })"
        @click="draw(state.current)"
      />
      <q-btn
        v-if="state.next"
        unelevated
        no-caps
        color="primary"
        icon="casino"
        :label="t('swiss.draw', { n: state.next })"
        @click="draw(state.next)"
      />
    </template>
  </q-banner>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import { drawRound, swissState } from "@/domain/swiss";
import { useTournamentStore } from "@/stores/tournament";

/** Stand des Schweizer Systems, von hier wird die nächste Runde ausgelost */
const { t } = useI18n();
const store = useTournamentStore();
const { teamName } = useLabels();

const state = computed(() => store.current && swissState(store.current));
const text = computed(() => {
  const { open, next, current, rounds } = state.value!;
  if (next) return t("swiss.ready", { n: next });
  if (open > 0)
    return t(current === rounds ? "swiss.lastOpen" : "swiss.open", open);
  return current === rounds ? t("swiss.done") : t("swiss.missing");
});
const byes = computed(() =>
  (store.view?.byes.get(state.value?.current ?? 0) ?? [])
    .map(teamName)
    .join(", ")
);

const draw = (round: number) =>
  store.change(draft => drawRound(draft, round, Math.random));
</script>
