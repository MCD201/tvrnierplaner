<template>
  <q-item
    :clickable="status?.kind !== 'void'"
    :class="{ void: status?.kind === 'void' }"
    @click="select"
  >
    <q-item-section side class="date numbers">
      <template v-if="appointment">
        <div class="text-black">{{ longDate(appointment.date) }}</div>
        <div class="text-caption">{{ timeName(fixture) }}</div>
      </template>
      <span v-else class="text-negative">{{
        t("league.schedule.noDate")
      }}</span>
    </q-item-section>
    <q-item-section>
      <q-item-label caption>
        {{ t("match.number", { n: fixture.number }) }} ·
        {{ venueName(fixture) }}
        <template v-if="gameName(fixture)">
          · {{ gameName(fixture) }}
        </template>
        <q-icon v-if="flagged" name="warning" color="accent" size="16px" />
      </q-item-label>
      <div class="teams">
        <span :class="{ 'text-weight-bold': winner === 0 }">
          {{ teamName(fixture.home) }}
        </span>
        <span class="text-grey-7">{{ t("match.versus") }}</span>
        <span :class="{ 'text-weight-bold': winner === 1 }">
          {{ teamName(fixture.away) }}
        </span>
      </div>
      <q-item-label v-if="movedNote(fixture)" caption>
        {{ movedNote(fixture) }}
      </q-item-label>
    </q-item-section>
    <q-item-section side class="text-right">
      <template v-if="status?.result">
        <div class="text-h6 text-black numbers">{{ scoreOf(fixture) }}</div>
        <div class="text-caption numbers">
          {{ noteOf(fixture) || setsOf(fixture) }}
        </div>
      </template>
      <span v-else-if="status?.kind === 'void'">{{ noteOf(fixture) }}</span>
      <slot v-else />
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { statusOf } from "@/domain/league/status";
import type { Fixture } from "@/domain/league/types";
import { winnerSide } from "@/domain/result";
import { useLeagueStore } from "@/stores/league";

const { fixture } = defineProps<{ fixture: Fixture; flagged?: boolean }>();
const emit = defineEmits<{ select: [] }>();
const { t } = useI18n();
const store = useLeagueStore();
const {
  teamName,
  longDate,
  timeName,
  venueName,
  gameName,
  scoreOf,
  setsOf,
  noteOf,
  movedNote,
  appointmentOf
} = useLeagueLabels();

const appointment = computed(() => appointmentOf(fixture));
const status = computed(
  () => store.current && statusOf(store.current, fixture)
);
const winner = computed(() =>
  status.value?.result ? winnerSide(status.value.result.sets) : null
);

function select() {
  if (status.value?.kind !== "void") emit("select");
}
</script>

<style scoped>
.void {
  opacity: 0.65;
}
.date {
  min-width: 128px;
  align-items: flex-start;
}
.teams {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  font-size: 16px;
}
</style>
