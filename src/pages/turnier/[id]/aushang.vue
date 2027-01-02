<template>
  <NeedsDraw v-if="!tournament?.draw" />
  <div v-else class="stack">
    <q-card flat bordered class="print-hide">
      <q-card-section class="stack">
        <q-option-group v-model="kind" inline :options="kinds" />
        <div class="row items-center q-gutter-md">
          <q-btn-toggle
            v-model="paper"
            no-caps
            unelevated
            toggle-color="primary"
            color="white"
            text-color="primary"
            :aria-label="t('prints.paper')"
            :options="papers"
          />
          <q-select
            v-if="kind === 'teams'"
            v-model="teamId"
            class="filter"
            outlined
            dense
            emit-value
            map-options
            :label="t('prints.team')"
            :options="teamOptions"
          />
          <q-select
            v-if="kind === 'reports'"
            v-model="phase"
            class="filter"
            outlined
            dense
            emit-value
            map-options
            :label="t('prints.reportPhase')"
            :options="phaseOptions"
          />
          <q-space />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="print"
            :disable="!available"
            :label="t('prints.print')"
            @click="sheets?.print()"
          />
        </div>
        <q-banner v-if="hasProblems" rounded dense class="bg-amber-2">
          {{ t("prints.problems") }}
        </q-banner>
      </q-card-section>
    </q-card>

    <q-card v-if="!available" flat bordered class="print-hide">
      <q-card-section class="column items-center q-pa-xl">
        <div class="q-mb-md text-grey-8">{{ t("prints.needsPlan") }}</div>
        <q-btn
          unelevated
          no-caps
          color="primary"
          :to="`/turnier/${tournament.id}/zeitplan`"
          :label="t('prints.toPlan')"
        />
      </q-card-section>
    </q-card>

    <PrintPaper
      v-else
      ref="sheets"
      :paper="paper"
      :landscape="isLandscape"
      :footer="usesPlan ? stamp : printed"
      @before-print="takeStamp"
    >
      <template v-if="kind === 'plan'">
        <PrintSheet
          v-for="day in days"
          :key="day"
          :title="days.length > 1 || hasDate ? dayName(day) : documentName"
          :stamp="stamp"
        >
          <PlanGrid :day="day" />
        </PrintSheet>
      </template>
      <template v-else-if="kind === 'courts'">
        <PrintSheet
          v-for="court in courts"
          :key="court"
          :title="t('plan.court', { n: court })"
          :stamp="stamp"
        >
          <PrintCourt :court="court" />
        </PrintSheet>
      </template>
      <PrintSheet
        v-else-if="kind === 'teams'"
        :title="documentName"
        :stamp="stamp"
      >
        <PrintTeam v-for="id in teamIds" :key="id" :team-id="id" />
      </PrintSheet>
      <PrintSheet
        v-else-if="kind === 'tables'"
        :title="documentName"
        :stamp="printed"
      >
        <GroupTables />
      </PrintSheet>
      <PrintSheet
        v-else-if="kind === 'bracket'"
        :title="documentName"
        :stamp="tournament.plan ? stamp : printed"
      >
        <BracketTree class="bracket" :class="{ large: isLargeBracket }" />
      </PrintSheet>
      <template v-else-if="kind === 'reports'">
        <PrintReport
          v-for="item in reports"
          :key="item.match.id"
          :item="item"
          :stamp="tournament.plan ? stamp : ''"
        />
        <div v-if="reports.length === 0">{{ t("prints.noReports") }}</div>
      </template>
      <PrintSheet v-else :title="documentName" :stamp="printed">
        <PrintRules :tournament="tournament" />
      </PrintSheet>
    </PrintPaper>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import BracketTree from "@/components/BracketTree.vue";
import GroupTables from "@/components/GroupTables.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import PlanGrid from "@/components/PlanGrid.vue";
import PrintCourt from "@/components/print/PrintCourt.vue";
import PrintPaper from "@/components/print/PrintPaper.vue";
import PrintReport from "@/components/print/PrintReport.vue";
import PrintRules from "@/components/print/PrintRules.vue";
import PrintSheet from "@/components/print/PrintSheet.vue";
import PrintTeam from "@/components/print/PrintTeam.vue";
import { useLabels } from "@/composables/useLabels";
import { usePlanProblems } from "@/composables/usePlanProblems";
import { nextNotice, planDays, plannedMatches } from "@/domain/plan";
import { hasGroupPhase, hasKnockoutPhase } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

type Kind =
  | "plan"
  | "courts"
  | "teams"
  | "tables"
  | "bracket"
  | "reports"
  | "rules";

const { t, d } = useI18n();
const store = useTournamentStore();
const { dayName } = useLabels();
const { check } = usePlanProblems();

const kind = ref<Kind>("plan");
const paper = ref<"A4" | "A3">("A4");
const teamId = ref("");
const phase = ref<"all" | "group" | "knockout">("all");
const sheets = ref<InstanceType<typeof PrintPaper>>();
const now = ref(new Date().toISOString());

const tournament = computed(() => store.current);
const formatKind = computed(() => tournament.value?.format.kind);

const kinds = computed(() =>
  (
    [
      "plan",
      "courts",
      "teams",
      "tables",
      "bracket",
      "reports",
      "rules"
    ] as const
  )
    .filter(
      value =>
        !tournament.value ||
        ((value !== "tables" || hasGroupPhase(tournament.value.format)) &&
          (value !== "bracket" || hasKnockoutPhase(tournament.value.format)))
    )
    .map(value => ({ value, label: t(`prints.documents.${value}`) }))
);
const documentName = computed(() => t(`prints.documents.${kind.value}`));
const papers = (["A4", "A3"] as const).map(value => ({ value, label: value }));

const showsPlan = computed(() =>
  ["plan", "courts", "teams"].includes(kind.value)
);
/** Enthält Zeiten oder Felder und trägt deshalb die Nummer des Plans */
const usesPlan = computed(
  () =>
    !!tournament.value?.plan &&
    kind.value !== "tables" &&
    kind.value !== "rules"
);
const available = computed(() => !showsPlan.value || !!tournament.value?.plan);
const hasProblems = computed(
  () =>
    !!tournament.value?.plan &&
    (showsPlan.value || kind.value === "reports") &&
    check(tournament.value).length > 0
);

const planned = computed(() =>
  tournament.value ? plannedMatches(tournament.value) : []
);
const days = computed(() =>
  tournament.value
    ? planDays(tournament.value).filter(day =>
        planned.value.some(p => p.entry.day === day)
      )
    : []
);
const hasDate = computed(() => !!tournament.value?.days[0]?.date);
const courts = computed(() =>
  [...new Set(planned.value.map(p => p.entry.court))].toSorted((a, b) => a - b)
);
const sortedTeams = computed(() =>
  (tournament.value?.teams ?? []).toSorted((a, b) =>
    a.name.localeCompare(b.name, "de", { numeric: true })
  )
);
const teamOptions = computed(() => [
  { value: "", label: t("prints.allTeams") },
  ...sortedTeams.value.map(team => ({ value: team.id, label: team.name }))
]);
const teamIds = computed(() =>
  teamId.value ? [teamId.value] : sortedTeams.value.map(team => team.id)
);

const phaseOptions = computed(() =>
  (["all", "group", "knockout"] as const)
    .filter(value => value === "all" || formatKind.value === "groupsKnockout")
    .map(value => ({ value, label: t(`prints.reportPhases.${value}`) }))
);
const reports = computed(() =>
  (store.view?.matches ?? [])
    .filter(
      ({ match, status }) =>
        status === "open" &&
        // Vor der Auslosung einer Schweizer Runde fehlen noch die Namen
        !match.slots.some(s => store.view?.trace(s).kind === "seat") &&
        (phase.value === "all" || match.phase === phase.value)
    )
    .toSorted((a, b) => a.match.number - b.match.number)
);

/** Ab 16 Spielen in der ersten Runde passt der Baum nur hochkant */
const isLargeBracket = computed(() =>
  tournament.value?.draw?.matches.some(
    m => m.phase === "knockout" && m.bestPlace === 1 && m.size >= 32
  )
);
const isLandscape = computed(() =>
  kind.value === "bracket"
    ? !isLargeBracket.value
    : kind.value === "plan" && courts.value.length > 4
);

const date = (iso: string) =>
  d(new Date(iso), { dateStyle: "short", timeStyle: "short" });
const printed = computed(() => t("prints.printed", { date: date(now.value) }));
const stamp = computed(() => {
  if (!tournament.value?.plan) return printed.value;
  const { revision, printedAt } = nextNotice(tournament.value, now.value);
  return t("prints.revision", { n: revision, date: date(printedAt) });
});

/** Erst beim Drucken wird die angezeigte Nummer vergeben */
function takeStamp() {
  now.value = new Date().toISOString();
  if (tournament.value && usesPlan.value)
    store.setNotice(nextNotice(tournament.value, now.value));
}
</script>

<style scoped>
.filter {
  min-width: 220px;
}
.bracket :deep(.tree) {
  min-width: 0;
}
.bracket :deep(.column-box) {
  flex: 1;
  width: auto;
  min-width: 0;
}
.bracket :deep(.cell) {
  break-inside: avoid;
  padding: 0.2em 0;
}
.bracket :deep(.bracket-match),
.bracket :deep(.bye) {
  padding: 0.2em 0.6em;
}
.bracket :deep(.caption) {
  font-size: 0.85em;
}
.bracket.large {
  font-size: 0.8em;
}
</style>
