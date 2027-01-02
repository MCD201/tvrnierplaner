<template>
  <!-- Ohne no-refocus öffnet das Loslassen der Entertaste das Spiel gleich wieder -->
  <q-dialog
    no-refocus
    :model-value="matchId !== null"
    transition-duration="120"
    @update:model-value="emit('close')"
  >
    <q-card v-if="item && mode" style="width: 520px">
      <ScoreForm
        :title="`${t('match.number', { n: item.match.number })} · ${matchTitle(item.match)}`"
        :names="[sideName(item, 0), sideName(item, 1)]"
        :mode="mode"
        :must-decide="mustDecide(item.match, mode)"
        :stored="store.current?.results[item.match.id]?.sets ?? []"
        :warning="warning"
        @save="save"
        @remove="remove"
      />
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import ScoreForm from "@/components/ScoreForm.vue";
import { useGuardedChange } from "@/composables/useGuardedChange";
import { useLabels } from "@/composables/useLabels";
import type { SetScore } from "@/domain/types";
import { matchMode, mustDecide } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

const { matchId } = defineProps<{ matchId: string | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useTournamentStore();
const guardedChange = useGuardedChange();
const { sideName, matchTitle, teamName } = useLabels();

const item = computed(() =>
  store.view?.matches.find(m => m.match.id === matchId)
);
const mode = computed(() =>
  store.current && item.value
    ? matchMode(store.current, item.value.match)
    : null
);

const expectedName = (side: 0 | 1) => {
  const teamId = item.value?.expected[side];
  return teamId ? teamName(teamId) : t("result.unknown");
};
const warning = computed(() =>
  item.value?.conflict
    ? t("result.conflict", { a: expectedName(0), b: expectedName(1) })
    : ""
);

async function save(sets: SetScore[]) {
  const [a, b] = item.value?.teamIds ?? [null, null];
  if (!matchId || !a || !b) return;
  const saved = await guardedChange(draft => {
    draft.results[matchId] = {
      sets: sets.map(([x, y]) => [x, y]),
      teamIds: [a, b],
      enteredAt: draft.results[matchId]?.enteredAt ?? new Date().toISOString()
    };
  });
  if (saved) emit("close");
}

async function remove() {
  if (!matchId) return;
  const removed = await guardedChange(draft => {
    delete draft.results[matchId];
  });
  if (removed) emit("close");
}
</script>
