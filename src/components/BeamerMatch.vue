<template>
  <div class="match" :class="{ current }">
    <div class="line">
      <strong>{{ label }}</strong>
      <span class="numbers">{{
        dayTime(planned.entry.day, planned.entry.start)
      }}</span>
    </div>
    <div class="team">{{ placeName(planned.match.slots[0]) }}</div>
    <div class="team">{{ placeName(planned.match.slots[1]) }}</div>
    <div class="small">
      {{ matchTitle(planned.match) }}
      <template v-if="planned.entry.referee">
        · {{ t("plan.referee", { team: placeName(planned.entry.referee) }) }}
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import type { Planned } from "@/domain/schedule";

const { planned, label, current } = defineProps<{
  planned: Planned;
  label: string;
  /** Läuft gerade und wird hervorgehoben */
  current?: boolean;
}>();
const { t } = useI18n();
const { placeName, matchTitle, dayTime } = useLabels();
</script>

<style scoped>
.match {
  margin-bottom: 0.6em;
  padding: 0.4em 0.6em;
  border: 2px solid #bdbdbd;
  border-radius: 0.3em;
}
.current {
  background: #fff3cd;
  border-color: #c77700;
}
.line {
  display: flex;
  justify-content: space-between;
}
.team {
  overflow: hidden;
  font-size: 1.25em;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.small {
  font-size: 0.85em;
}
</style>
