<template>
  <component
    :is="ready ? 'button' : 'div'"
    class="bracket-match"
    :class="{ conflict: item.conflict }"
    @click="ready && emit('select')"
  >
    <span class="caption">
      {{ t("match.number", { n: item.match.number }) }}
      <template v-if="showTitle">· {{ matchTitle(item.match) }}</template>
      <template v-if="entry && !note">
        · {{ entryTime(entry) }} ·
        {{ t("plan.court", { n: entry.court }) }}
      </template>
      <template v-if="note">· {{ note }}</template>
    </span>
    <span
      v-for="side in [0, 1] as const"
      :key="side"
      class="side"
      :class="{
        'text-weight-bold': winner === side,
        'text-grey-7': !item.teamIds[side]
      }"
    >
      <span class="name">{{ sideName(item, side) }}</span>
      <span v-if="sets" class="numbers">{{ sets[side] }}</span>
    </span>
  </component>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import { tally, winnerSide } from "@/domain/result";
import type { MatchView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

const { item } = defineProps<{ item: MatchView; showTitle?: boolean }>();
const emit = defineEmits<{ select: [] }>();
const { t } = useI18n();
const store = useTournamentStore();
const { sideName, matchTitle, entryTime, statusText } = useLabels();

const note = computed(() => statusText(item));
const ready = computed(
  () => !note.value && item.teamIds.every(id => id !== null)
);
const entry = computed(() => store.current?.plan?.entries[item.match.id]);
const result = computed(() => store.current?.results[item.match.id]);
const sets = computed(() => result.value && tally(result.value.sets).sets);
const winner = computed(() =>
  result.value ? winnerSide(result.value.sets) : item.walkoverWinner
);
</script>

<style scoped>
.bracket-match {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 6px 10px;
  font: inherit;
  text-align: left;
  color: inherit;
  background: white;
  border: 1px solid rgb(0 0 0 / 16%);
  border-radius: 4px;
}
button.bracket-match {
  cursor: pointer;
}
button.bracket-match:hover {
  border-color: var(--q-primary);
}
.bracket-match.conflict {
  border: 2px solid var(--q-warning);
}
.caption {
  font-size: 12px;
  color: rgb(0 0 0 / 60%);
}
.side {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
