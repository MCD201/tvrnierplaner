<template>
  <div v-if="league" class="stack">
    <q-card v-if="!league.fixtures" flat bordered>
      <q-card-section class="stack">
        <h2 class="text-h6 q-my-none">{{ t("league.schedule.heading") }}</h2>
        <q-banner v-if="issues.length > 0" rounded class="bg-amber-2">
          {{ t("league.schedule.missing") }}
          <ul class="q-my-xs q-pl-lg">
            <li v-for="issue in issues" :key="issue">{{ issue }}</li>
          </ul>
          <template #action>
            <q-btn
              unelevated
              no-caps
              color="primary"
              :to="`/liga/${league.id}`"
              :label="t('league.schedule.toTeams')"
            />
          </template>
        </q-banner>
        <template v-else>
          <div class="facts numbers">
            <div>
              <div class="text-caption text-grey-8">
                {{ t("league.schedule.needed") }}
              </div>
              <div class="text-h6">{{ season.rounds }}</div>
            </div>
            <div>
              <div class="text-caption text-grey-8">
                {{ t("league.schedule.weeks") }}
              </div>
              <div class="text-h6">{{ season.weeks }}</div>
            </div>
          </div>
          <div :class="{ 'text-accent': season.weeks < season.rounds }">
            {{
              season.weeks < season.rounds
                ? t("league.schedule.weeksShort")
                : t("league.schedule.weeksOk")
            }}
          </div>
          <div
            v-for="{ venueId, needed, available } in season.fullVenues"
            :key="venueId"
            class="text-accent"
          >
            {{
              t("league.schedule.venueShort", {
                venue: league.venues.find(v => v.id === venueId)?.name ?? "",
                needed,
                available
              })
            }}
          </div>
          <div>
            <q-btn
              unelevated
              no-caps
              size="lg"
              color="primary"
              icon="auto_awesome"
              :loading="working"
              :label="t('league.schedule.create')"
              @click="create"
            />
          </div>
        </template>
      </q-card-section>
    </q-card>

    <template v-else>
      <q-card flat bordered>
        <q-card-section class="row items-center q-gutter-md">
          <div class="facts numbers col">
            <div v-for="[label, value] in facts" :key="label">
              <div class="text-caption text-grey-8">{{ label }}</div>
              <div class="text-subtitle1">{{ value }}</div>
            </div>
          </div>
          <template v-if="!store.hasResults">
            <q-btn
              flat
              no-caps
              color="negative"
              icon="delete"
              :label="t('league.schedule.discard')"
              @click="discard"
            />
            <q-btn
              outline
              no-caps
              color="primary"
              icon="auto_awesome"
              :loading="working"
              :disable="issues.length > 0"
              :label="t('league.schedule.recreate')"
              @click="recreate"
            />
          </template>
        </q-card-section>
        <q-card-section
          v-if="store.hasResults"
          class="q-pt-none text-body2 text-grey-8"
        >
          {{ t("league.schedule.locked") }}
        </q-card-section>
      </q-card>

      <q-banner v-if="problems.length > 0" rounded class="bg-amber-2">
        {{ t("league.schedule.problems", problems.length) }}
        <ul class="q-my-xs q-pl-lg">
          <li v-for="line in problems.slice(0, 8)" :key="line">{{ line }}</li>
        </ul>
        <template v-if="problems.length > 8">
          {{ t("league.schedule.more", problems.length - 8) }}
        </template>
      </q-banner>

      <div class="row items-center q-col-gutter-sm">
        <div class="col-12 col-sm text-body2 text-grey-8">
          {{ t("league.schedule.hint") }}
        </div>
        <TeamFilter v-model="team" class="col-12 col-sm-4" />
      </div>

      <RoundList :fixtures="visible" :show-idle="!team">
        <template #default="{ fixture }">
          <FixtureRow
            :fixture="fixture"
            :flagged="flagged.has(fixture.id)"
            @select="selected = fixture"
          >
            <q-icon name="edit_calendar" />
          </FixtureRow>
        </template>
      </RoundList>
      <AppointmentDialog :fixture="selected" @close="selected = null" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import AppointmentDialog from "@/components/league/AppointmentDialog.vue";
import FixtureRow from "@/components/league/FixtureRow.vue";
import RoundList from "@/components/league/RoundList.vue";
import TeamFilter from "@/components/league/TeamFilter.vue";
import { useConfirm } from "@/composables/useConfirm";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import {
  leagueIssues,
  leagueProblems,
  summarizeSeason
} from "@/domain/league/check";
import { forecast, planSeason } from "@/domain/league/planner";
import type { Fixture } from "@/domain/league/types";
import { discardPlan } from "@/domain/league/view";
import { useLeagueStore } from "@/stores/league";

const { t, n } = useI18n();
const store = useLeagueStore();
const confirm = useConfirm();
const { teamName, teamList, longDate, problemText } = useLeagueLabels();

const league = computed(() => store.current);
const working = ref(false);
const team = ref<string | null>(null);
const selected = ref<Fixture | null>(null);

const issues = computed(() =>
  league.value
    ? leagueIssues(league.value).map(issue =>
        t(`league.issues.${issue.kind}`, {
          teams: "teamIds" in issue ? teamList(issue.teamIds) : ""
        })
      )
    : []
);
const season = computed(() =>
  league.value
    ? forecast(league.value)
    : { rounds: 0, weeks: 0, fullVenues: [] }
);

const facts = computed(() => {
  const summary = league.value && summarizeSeason(league.value);
  if (!summary) return [];
  const { first, last, freeWeeks, doubleWeeks, longestRun } = summary;
  return [
    [t("league.schedule.first"), longDate(first)],
    [t("league.schedule.last"), longDate(last)],
    [t("league.schedule.freeWeeks"), n(freeWeeks)],
    [t("league.schedule.doubleWeeks"), n(doubleWeeks)],
    [t("league.schedule.longestRun"), n(longestRun)]
  ] as const;
});

const found = computed(() =>
  league.value ? leagueProblems(league.value) : []
);
const flagged = computed(() => new Set(found.value.map(p => p.fixtureId)));
const problems = computed(() => {
  const byId = new Map(league.value?.fixtures?.map(f => [f.id, f]));
  return found.value.map(problem => {
    const { number, home, away } = byId.get(problem.fixtureId)!;
    return t("league.problem.of", {
      n: number,
      home: teamName(home),
      away: teamName(away),
      text: problemText(problem)
    });
  });
});

const visible = computed(() =>
  (league.value?.fixtures ?? []).filter(
    f => !team.value || f.home === team.value || f.away === team.value
  )
);

async function create() {
  working.value = true;
  // Der Ladekreis soll erscheinen, bevor die Rechnung den Browser belegt
  await new Promise(resolve => setTimeout(resolve, 50));
  store.change(draft => planSeason(draft, Math.random));
  working.value = false;
}

async function recreate() {
  const sure = await confirm(
    t("league.schedule.recreateTitle"),
    t("league.schedule.recreateText"),
    t("league.schedule.recreate"),
    "primary"
  );
  if (sure) await create();
}

async function discard() {
  const sure = await confirm(
    t("league.schedule.discardTitle"),
    t("league.schedule.discardText"),
    t("league.schedule.discard")
  );
  if (sure) store.change(discardPlan);
}
</script>

<style scoped>
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 32px;
}
</style>
