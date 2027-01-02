<template>
  <NeedsLeaguePlan v-if="!league?.fixtures" />
  <div v-else class="stack">
    <div class="row items-center q-gutter-sm">
      <q-btn-toggle
        v-model="filter"
        no-caps
        unelevated
        toggle-color="primary"
        color="white"
        text-color="primary"
        :options="filters"
      />
      <TeamFilter v-model="team" class="team" />
      <q-space />
      <span class="text-grey-8 numbers">
        {{ t("matches.progress", progress) }}
      </span>
    </div>
    <q-linear-progress
      :value="progress.total && progress.played / progress.total"
      rounded
    />

    <div v-if="visible.length === 0" class="text-center text-grey-8 q-pa-xl">
      {{
        filter === "open" && !team
          ? t("matches.noneOpen")
          : t("matches.noneFound")
      }}
    </div>
    <RoundList :fixtures="visible">
      <template #default="{ fixture }">
        <FixtureRow :fixture="fixture" @select="selected = fixture">
          <div class="row items-center no-wrap q-gutter-sm">
            <q-btn
              flat
              round
              dense
              icon="edit_calendar"
              :aria-label="
                t('league.appointment.change', { n: fixture.number })
              "
              @click.stop="moving = fixture"
            />
            <span class="text-primary">{{ t("matches.enter") }}</span>
          </div>
        </FixtureRow>
      </template>
    </RoundList>

    <LeagueResultDialog :fixture="selected" @close="selected = null" />
    <AppointmentDialog :fixture="moving" @close="moving = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import AppointmentDialog from "@/components/league/AppointmentDialog.vue";
import FixtureRow from "@/components/league/FixtureRow.vue";
import LeagueResultDialog from "@/components/league/LeagueResultDialog.vue";
import NeedsLeaguePlan from "@/components/league/NeedsLeaguePlan.vue";
import RoundList from "@/components/league/RoundList.vue";
import TeamFilter from "@/components/league/TeamFilter.vue";
import { progressOf, statusOf } from "@/domain/league/status";
import type { Fixture } from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

const { t } = useI18n();
const store = useLeagueStore();
const league = computed(() => store.current);

const filter = ref<"open" | "played" | "all">("open");
const filters = (["open", "played", "all"] as const).map(value => ({
  value,
  label: t(`matches.${value}`)
}));
const team = ref<string | null>(null);
const selected = ref<Fixture | null>(null);
const moving = ref<Fixture | null>(null);

const progress = computed(() =>
  league.value ? progressOf(league.value) : { played: 0, total: 0 }
);
const visible = computed(() =>
  (league.value?.fixtures ?? []).filter(f => {
    if (team.value && f.home !== team.value && f.away !== team.value)
      return false;
    if (filter.value === "all") return true;
    const { kind } = statusOf(league.value!, f);
    return filter.value === "open"
      ? kind === "open"
      : kind === "played" || kind === "forfeit";
  })
);
</script>

<style scoped>
.team {
  width: 240px;
}
</style>
