<template>
  <q-dialog
    :model-value="fixture !== null"
    transition-duration="120"
    @update:model-value="emit('close')"
  >
    <q-card
      v-if="fixture && store.current"
      style="width: 680px; max-width: 95vw"
    >
      <ScoreForm
        :title="`${t('match.number', { n: fixture.number })} · ${t('league.schedule.round', { n: fixture.round })}`"
        :names="[teamName(fixture.home), teamName(fixture.away)]"
        :mode="store.current.mode"
        :must-decide="needsDecider(store.current.mode)"
        :stored="store.current.results[fixture.id]?.sets ?? []"
        @save="save"
        @remove="remove"
      />
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

import ScoreForm from "@/components/ScoreForm.vue";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { Fixture } from "@/domain/league/types";
import { needsDecider } from "@/domain/league/view";
import type { SetScore } from "@/domain/types";
import { useLeagueStore } from "@/stores/league";

const { fixture } = defineProps<{ fixture: Fixture | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useLeagueStore();
const { teamName } = useLeagueLabels();

function save(sets: SetScore[]) {
  const { id, home, away } = fixture!;
  store.change(league => {
    league.results[id] = {
      sets: sets.map(([a, b]) => [a, b]),
      teamIds: [home, away],
      enteredAt: league.results[id]?.enteredAt ?? new Date().toISOString()
    };
  });
  emit("close");
}

function remove() {
  const { id } = fixture!;
  store.change(league => {
    delete league.results[id];
  });
  emit("close");
}
</script>
