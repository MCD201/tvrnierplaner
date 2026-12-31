<template>
  <tr>
    <td class="condition">{{ condition }}</td>
    <td class="time numbers">{{ entryTime(item.entry) }}</td>
    <td class="court">{{ t("plan.court", { n: item.entry.court }) }}</td>
    <td class="role" :class="{ play: item.role === 'play' }">
      {{ item.role === "play" ? t("prints.plays") : t("prints.referees") }}
    </td>
    <td>
      {{ text }}
      <small>({{ t("match.number", { n: item.match.number }) }})</small>
    </td>
  </tr>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import type { Appearance } from "@/domain/schedule";

/** Ein Einsatz im Plan pro Team, als Spiel oder als Schiedsgericht */
const { item, condition = "" } = defineProps<{
  item: Appearance;
  condition?: string;
}>();
const { t } = useI18n();
const { placeName, entryTime } = useLabels();

const text = computed(() => {
  const [a, b] = item.match.slots.map(placeName) as [string, string];
  if (item.side === null) return t("prints.between", { a, b });
  return t("prints.against", { team: item.side === 0 ? b : a });
});
</script>

<style scoped>
.condition {
  width: 8em;
}
.time {
  width: 1%;
  font-weight: 700;
  white-space: nowrap;
}
.court {
  width: 5em;
}
.role {
  width: 5em;
}
.play {
  font-weight: 700;
}
</style>
