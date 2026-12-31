<template>
  <div v-if="tournament" class="stack">
    <q-card flat bordered>
      <q-expansion-item
        :default-opened="!tournament.plan"
        :label="t('plan.settings')"
        :caption="tournament.plan ? t('plan.settingsHint') : ''"
        header-class="text-h6"
      >
        <q-card-section class="settings">
          <PlanSettings :tournament="tournament" />
        </q-card-section>
      </q-expansion-item>
    </q-card>

    <NeedsDraw v-if="!tournament.draw" />
    <template v-else>
      <q-card flat bordered>
        <q-card-section class="row items-center q-gutter-md">
          <template v-if="summary">
            <div v-for="[name, value] in facts" :key="name">
              <div class="text-caption text-grey-8">{{ name }}</div>
              <div class="text-subtitle1 numbers">{{ value }}</div>
            </div>
          </template>
          <div v-else>{{ t("plan.none") }}</div>
          <q-space />
          <q-btn
            v-if="summary"
            flat
            no-caps
            color="primary"
            icon="print"
            :to="`/turnier/${tournament.id}/aushang`"
            :label="t('plan.print')"
          />
          <q-btn
            no-caps
            color="primary"
            icon="auto_awesome"
            :unelevated="!summary"
            :outline="!!summary"
            :loading="working"
            :label="summary ? t('plan.recreate') : t('plan.create')"
            @click="create"
          />
        </q-card-section>
      </q-card>

      <template v-if="summary">
        <LivePanel />
        <q-banner v-if="outdated" rounded class="bg-amber-2">
          {{ t("plan.outdated") }}
        </q-banner>
        <q-banner
          v-if="summary.overtime > 0"
          rounded
          class="bg-red-1 text-negative"
        >
          {{ t("plan.overtime", { duration: duration(summary.overtime) }) }}
        </q-banner>
        <q-banner v-if="problems.length > 0" rounded class="bg-amber-2">
          {{ t("plan.problemCount", problems.length) }}
          <ul class="q-my-xs q-pl-md">
            <li v-for="problem in problems.slice(0, 6)" :key="problem">
              {{ problem }}
            </li>
          </ul>
          <div v-if="problems.length > 6">
            {{ t("plan.more", { n: problems.length - 6 }) }}
          </div>
        </q-banner>
        <div class="row items-center q-col-gutter-md">
          <div class="col text-body2 text-grey-8">{{ t("plan.editHint") }}</div>
          <div class="col-12 col-sm-4">
            <q-select
              v-model="team"
              outlined
              dense
              clearable
              emit-value
              map-options
              bg-color="white"
              :options="teamOptions"
              :label="t('plan.highlight')"
            />
          </div>
        </div>

        <q-card v-for="day in days" :key="day" flat bordered class="wide">
          <q-card-section v-if="days.length > 1" class="text-subtitle1">
            {{ dayName(day) }}
          </q-card-section>
          <div class="scroll">
            <PlanGrid
              editable
              :day="day"
              :flagged="flagged"
              :team="team"
              @select="matchId => (selected = matchId)"
              @move="move"
              @swap="swap"
            />
          </div>
        </q-card>
      </template>
      <PlanDialog :match-id="selected" @close="selected = null" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";

import LivePanel from "@/components/LivePanel.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import PlanDialog from "@/components/PlanDialog.vue";
import PlanGrid from "@/components/PlanGrid.vue";
import PlanSettings from "@/components/PlanSettings.vue";
import { useConfirm } from "@/composables/useConfirm";
import { useLabels } from "@/composables/useLabels";
import { usePlanProblems } from "@/composables/usePlanProblems";
import {
  generatePlan,
  hasOutdatedMinutes,
  moveMatch,
  planDays,
  summarizePlan,
  swapMatches,
  type Place
} from "@/domain/plan";
import type { Tournament } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

const { t, n } = useI18n();
const $q = useQuasar();
const store = useTournamentStore();
const confirm = useConfirm();
const { dayName, dayTime, duration } = useLabels();
/** Hervorgehobenes Team */
const team = ref<string | null>(null);
const teamOptions = computed(() =>
  (store.current?.teams ?? []).map(({ id, name }) => ({
    value: id,
    label: name
  }))
);
const { check, newProblems, problemText, isOvertime } = usePlanProblems();

const selected = ref<string | null>(null);
const working = ref(false);

const tournament = computed(() => store.current);
const summary = computed(() =>
  tournament.value ? summarizePlan(tournament.value) : null
);
const outdated = computed(
  () => !!tournament.value && hasOutdatedMinutes(tournament.value)
);
const days = computed(() =>
  tournament.value ? planDays(tournament.value) : []
);

const facts = computed(() => {
  if (!summary.value) return [];
  const { last, duties, backToBack } = summary.value;
  return [
    [t("plan.end"), dayTime(last.day, last.minute)],
    [
      t("plan.duties"),
      duties.min === duties.max
        ? n(duties.min)
        : t("summary.range", { min: duties.min, max: duties.max })
    ],
    [t("plan.backToBack"), n(backToBack)]
  ] as const;
});

const allProblems = computed(() =>
  tournament.value ? check(tournament.value) : []
);
const flagged = computed(
  () =>
    new Set(
      allProblems.value.flatMap(p =>
        p.otherId ? [p.matchId, p.otherId] : [p.matchId]
      )
    )
);
const problems = computed(() => [
  ...new Set(
    allProblems.value
      .filter(problem => !isOvertime(tournament.value!, problem))
      .map(problemText)
  )
]);

async function create() {
  const warnings = [
    ...(tournament.value?.plan?.edited ? [t("plan.recreateEdited")] : []),
    ...(store.hasResults && summary.value ? [t("plan.recreateResults")] : [])
  ];
  if (
    warnings.length > 0 &&
    !(await confirm(
      t("plan.recreateTitle"),
      warnings.join(" "),
      t("plan.recreate")
    ))
  )
    return;
  working.value = true;
  // Der Rechenlauf hält die Seite an, vorher soll die Anzeige noch wechseln
  await new Promise(resolve => setTimeout(resolve, 50));
  store.change(draft =>
    generatePlan(draft, Math.random, { tries: 3000, maxMs: 1500 })
  );
  working.value = false;
}

/** Blendet den letzten Hinweis aus, sein „Rückgängig“ gilt nur bis zum nächsten Zug */
let dismiss = () => {};
onBeforeUnmount(() => dismiss());

/** Übernimmt einen Zug mit der Maus und meldet, was dadurch nicht mehr passt */
function applyByHand(change: (draft: Tournament) => void) {
  const problem = newProblems(store.preview(change))[0];
  dismiss();
  store.change(change);
  if (problem)
    dismiss = $q.notify({
      message: t("plan.newProblems", { text: problemText(problem) }),
      color: "grey-9",
      timeout: 8000,
      actions: [{ label: t("app.undo"), color: "white", handler: store.undo }]
    });
}

const move = (matchId: string, place: Place) =>
  applyByHand(draft => moveMatch(draft, matchId, place));

const swap = (matchId: string, otherId: string) =>
  applyByHand(draft => swapMatches(draft, matchId, otherId));
</script>

<style scoped>
/* Der Plan nutzt die ganze Fensterbreite, nicht nur die Textspalte */
.wide {
  width: calc(100vw - 48px);
  margin-left: calc(50% - 50vw + 24px);
}
.scroll {
  overflow: auto;
  max-height: calc(100vh - 120px);
}
.settings {
  max-width: 720px;
}
</style>
