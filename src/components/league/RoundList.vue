<template>
  <q-card v-for="round in rounds" :key="round.number" flat bordered>
    <q-card-section class="row items-baseline q-gutter-x-md q-pb-sm">
      <h2 class="text-subtitle1 text-weight-medium q-my-none">
        {{ t("league.schedule.round", { n: round.number }) }}
      </h2>
      <span v-if="round.idle" class="text-caption text-grey-8">
        {{ t("league.schedule.idle", { teams: round.idle }) }}
      </span>
    </q-card-section>
    <q-list separator>
      <slot
        v-for="fixture in round.fixtures"
        :key="fixture.id"
        :fixture="fixture"
      />
    </q-list>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { Fixture } from "@/domain/league/types";
import { byDate, idleTeams } from "@/domain/league/view";
import { useLeagueStore } from "@/stores/league";

/** Spiele nach Spieltagen, darin nach Datum */
const { fixtures, showIdle } = defineProps<{
  fixtures: Fixture[];
  showIdle?: boolean;
}>();
defineSlots<{ default(props: { fixture: Fixture }): unknown }>();
const { t } = useI18n();
const store = useLeagueStore();
const { teamList } = useLeagueLabels();

const rounds = computed(() => {
  const league = store.current;
  if (!league) return [];
  const numbers = [...new Set(fixtures.map(f => f.round))];
  return numbers
    .toSorted((a, b) => a - b)
    .map(number => ({
      number,
      fixtures: byDate(
        league,
        fixtures.filter(f => f.round === number)
      ),
      idle: showIdle ? teamList(idleTeams(league, number)) : ""
    }));
});
</script>
