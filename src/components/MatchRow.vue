<template>
  <q-item
    :clickable="ready"
    :class="{ 'text-grey-7': !ready }"
    @click="ready && emit('select')"
  >
    <q-item-section side class="match-number numbers">
      <template v-if="entry">
        <div class="text-subtitle1 text-black">
          {{ formatTime(entry.start) }}
        </div>
        <div class="text-caption">
          {{ t("plan.court", { n: entry.court }) }}
        </div>
      </template>
      <template v-else>{{ item.match.number }}</template>
    </q-item-section>
    <q-item-section>
      <q-item-label caption>
        <template v-if="entry">
          {{ t("match.number", { n: item.match.number }) }} ·
        </template>
        {{ matchTitle(item.match) }}
        <template v-if="entry?.referee && !note">
          · {{ t("plan.referee", { team: placeName(entry.referee) }) }}
        </template>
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
      <span v-if="note" class="text-grey-8">{{ note }}</span>
      <template v-if="result">
        <div class="text-h6 text-black numbers">{{ setScore(item.match) }}</div>
        <div class="text-caption numbers">{{
          ballScore(item.match, result)
        }}</div>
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
import { formatTime } from "@/domain/time";
import type { MatchView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

const { item } = defineProps<{ item: MatchView }>();
const emit = defineEmits<{ select: [] }>();
const { t } = useI18n();
const store = useTournamentStore();
const { sideName, placeName, matchTitle, setScore, ballScore, statusText } =
  useLabels();

const note = computed(() => statusText(item));
const ready = computed(
  () => !note.value && item.teamIds.every(id => id !== null)
);
const entry = computed(() => store.current?.plan?.entries[item.match.id]);
const result = computed(() => store.current?.results[item.match.id]);
const winner = computed(() =>
  result.value ? winnerSide(result.value.sets) : item.walkoverWinner
);
</script>

<style scoped>
.match-number {
  min-width: 48px;
}
.text-grey-7 .q-item__label--caption {
  color: inherit;
}
.teams {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  font-size: 16px;
}
</style>
