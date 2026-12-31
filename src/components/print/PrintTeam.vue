<template>
  <article class="team">
    <h3>
      {{ teamName(teamId) }}
      <small v-if="group">{{ t("match.group", { group }) }}</small>
    </h3>
    <table class="list">
      <tbody>
        <AppearanceRow
          v-for="item in schedule.fixed"
          :key="item.match.id"
          :item="item"
        />
      </tbody>
      <tbody v-if="schedule.possible.length > 0">
        <tr>
          <th colspan="5" class="after">{{ t("prints.after") }}</th>
        </tr>
        <template v-for="way in schedule.possible" :key="slotKey(way.slot)">
          <AppearanceRow
            v-for="(item, i) in way.items"
            :key="item.match.id"
            :item="item"
            :condition="i === 0 ? conditionOf(way.slot) : ''"
          />
        </template>
      </tbody>
    </table>
    <p v-if="hasOpenRounds">{{ t("swiss.moreRounds") }}</p>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import AppearanceRow from "@/components/print/AppearanceRow.vue";
import { useLabels } from "@/composables/useLabels";
import { teamSchedule } from "@/domain/schedule";
import { slotKey } from "@/domain/slots";
import { swissState } from "@/domain/swiss";
import type { Slot } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

const { teamId } = defineProps<{ teamId: string }>();
const { t } = useI18n();
const store = useTournamentStore();
const { teamName } = useLabels();

const schedule = computed(() =>
  teamSchedule(store.current!, teamId, store.view!.resolve)
);
const group = computed(() => {
  const groups = store.current?.draw?.groups ?? [];
  return groups.length > 1
    ? groups.find(g => g.teamIds.includes(teamId))?.id
    : undefined;
});

const hasOpenRounds = computed(
  () =>
    !!store.current &&
    (swissState(store.current)?.rounds ?? 0) >
      (swissState(store.current)?.current ?? 0)
);

function conditionOf(slot: Slot): string {
  if (slot.kind === "rank") return t("prints.asRank", { rank: slot.rank });
  return slot.kind === "winner" ? t("prints.asWinner") : t("prints.asLoser");
}
</script>

<style scoped>
.team {
  break-inside: avoid;
}
.team + .team {
  margin-top: 1.6em;
}
h3 {
  margin: 0 0 0.3em;
  font-size: 1.4em;
  font-weight: 700;
  line-height: 1.2;
}
small {
  font-weight: 400;
}
.after {
  padding-top: 0.6em;
  text-align: left;
}
</style>
