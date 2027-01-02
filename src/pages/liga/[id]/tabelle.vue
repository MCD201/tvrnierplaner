<template>
  <NeedsLeaguePlan v-if="!store.current?.fixtures || !table" />
  <div v-else class="narrow stack">
    <div class="row items-center q-gutter-sm">
      <q-btn-toggle
        v-model="side"
        no-caps
        unelevated
        toggle-color="primary"
        color="white"
        text-color="primary"
        :aria-label="t('league.table.side')"
        :options="sides"
      />
      <q-select
        v-if="rounds.length > 1"
        v-model="until"
        class="until"
        outlined
        dense
        emit-value
        map-options
        bg-color="white"
        :options="rounds"
        :label="t('league.table.until')"
      />
      <q-space />
      <q-btn
        outline
        no-caps
        color="primary"
        icon="remove_circle_outline"
        :label="t('league.penalty.heading')"
        @click="penalizing = true"
      />
    </div>
    <GroupTable
      :group="table"
      :title="t(`league.table.title.${side}`)"
      :qualifiers="0"
      :note="penaltyNote(side !== 'all')"
      :chance-text="chances ? chanceText : undefined"
      @lot="teamIds => (tie = teamIds)"
    />
    <LeagueStats v-if="hasStats(store.current)" :league="store.current" />
    <LotDialog :team-ids="tie" @close="tie = null" @save="saveLot" />
    <PenaltyDialog v-model="penalizing" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import GroupTable from "@/components/GroupTable.vue";
import NeedsLeaguePlan from "@/components/league/NeedsLeaguePlan.vue";
import PenaltyDialog from "@/components/league/PenaltyDialog.vue";
import LeagueStats from "@/components/league/stats/LeagueStats.vue";
import LotDialog from "@/components/LotDialog.vue";
import { useChances } from "@/composables/useChances";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { hasStats } from "@/domain/league/stats";
import { statusOf } from "@/domain/league/status";
import { leagueTable } from "@/domain/league/view";
import { lotKey } from "@/domain/table";
import { useLeagueStore } from "@/stores/league";

const { t } = useI18n();
const store = useLeagueStore();
const { penaltyNote } = useLeagueLabels();
const tie = ref<string[] | null>(null);
const penalizing = ref(false);

const side = ref<"all" | "home" | "away">("all");
const sides = (["all", "home", "away"] as const).map(value => ({
  value,
  label: t(`league.table.${value}`)
}));

/** Spieltag, bis zu dem gezählt wird, null für den aktuellen Stand */
const until = ref<number | null>(null);
const rounds = computed(() => {
  const league = store.current;
  const played = (league?.fixtures ?? [])
    .filter(f => statusOf(league!, f).kind === "played")
    .map(f => f.round);
  const last = Math.max(0, ...played);
  return [
    { value: null, label: t("league.table.now") },
    ...Array.from({ length: last }, (_, i) => ({
      value: last - i,
      label: t("league.schedule.round", { n: last - i })
    }))
  ];
});

const table = computed(
  () =>
    store.current &&
    leagueTable(store.current, {
      side: side.value === "all" ? null : side.value,
      until: until.value
    })
);

// Ausschnitte zeigen vergangene Stände oder nur einen Teil der Spiele
const { chances, chanceText } = useChances(
  computed(() => side.value === "all" && until.value === null)
);

function saveLot(lot: string[]) {
  store.change(draft => {
    draft.lots[lotKey(lot)] = lot;
  });
  tie.value = null;
}
</script>

<style scoped>
.narrow {
  max-width: 800px;
}
.until {
  width: 180px;
}
</style>
