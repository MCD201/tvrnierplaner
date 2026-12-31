<template>
  <q-item
    :clickable="ready"
    :class="{ 'text-grey-7': !ready }"
    @click="ready && emit('select')"
  >
    <q-item-section side class="match-number numbers">
      {{ item.match.number }}
    </q-item-section>
    <q-item-section>
      <q-item-label caption>
        {{ matchTitle(item.match) }}
        <q-badge v-if="item.conflict" color="warning" text-color="black">
          {{ t("matches.conflict") }}
        </q-badge>
      </q-item-label>
      <div class="teams">
        <span :class="{ 'text-weight-bold': winner === 0 }">
          {{ sideName(item, 0) }}
        </span>
        <span class="text-grey-7">{{ t("match.versus") }}</span>
        <span :class="{ 'text-weight-bold': winner === 1 }">
          {{ sideName(item, 1) }}
        </span>
      </div>
    </q-item-section>
    <q-item-section side class="text-right">
      <template v-if="result">
        <div class="text-h6 text-black numbers">{{ setScore(result) }}</div>
        <div class="text-caption numbers">{{ ballScore(result) }}</div>
      </template>
      <span v-else-if="ready" class="text-primary">
        {{ t("matches.enter") }}
      </span>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import { winnerSide } from "@/domain/result";
import type { MatchView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

const { item } = defineProps<{ item: MatchView }>();
const emit = defineEmits<{ select: [] }>();
const { t } = useI18n();
const store = useTournamentStore();
const { sideName, matchTitle, setScore, ballScore } = useLabels();

const ready = computed(() => item.teamIds.every(id => id !== null));
const result = computed(() => store.current?.results[item.match.id]);
const winner = computed(() =>
  result.value ? winnerSide(result.value.sets) : null
);
</script>

<style scoped>
.match-number {
  min-width: 40px;
}
.teams {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  font-size: 16px;
}
</style>
