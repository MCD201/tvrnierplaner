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
            @click="print"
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

    <div v-else class="paper" :class="[paper, orientation]">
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
        <div class="tables">
          <GroupTable
            v-for="group in store.view?.groups"
            :key="group.groupId"
            :group="group"
            :title="
              store.view?.groups.length === 1
                ? t('tabs.tables')
                : t('match.group', { group: group.groupId })
            "
            :qualifiers="qualifiers"
          />
        </div>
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
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watchEffect } from "vue";
import { useI18n } from "vue-i18n";

import BracketTree from "@/components/BracketTree.vue";
import GroupTable from "@/components/GroupTable.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import PlanGrid from "@/components/PlanGrid.vue";
import PrintCourt from "@/components/print/PrintCourt.vue";
import PrintReport from "@/components/print/PrintReport.vue";
import PrintRules from "@/components/print/PrintRules.vue";
import PrintSheet from "@/components/print/PrintSheet.vue";
import PrintTeam from "@/components/print/PrintTeam.vue";
import { useLabels } from "@/composables/useLabels";
import { usePlanProblems } from "@/composables/usePlanProblems";
import { nextNotice, planDays, plannedMatches } from "@/domain/plan";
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
        !(value === "tables" && formatKind.value === "knockout") &&
        !(value === "bracket" && formatKind.value === "roundRobin")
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
const qualifiers = computed(() =>
  formatKind.value === "groupsKnockout"
    ? tournament.value!.format.qualifiers
    : 0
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
      ({ match }) =>
        !tournament.value?.results[match.id] &&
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
const orientation = computed(() => {
  const wide =
    kind.value === "bracket"
      ? !isLargeBracket.value
      : kind.value === "plan" && courts.value.length > 4;
  return wide ? "landscape" : "portrait";
});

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

async function print() {
  takeStamp();
  await nextTick();
  window.print();
}
// Für Strg+P
window.addEventListener("beforeprint", takeStamp);

// Papierformat, Ränder und Seitenzahl kennt nur @page
const pageStyle = document.createElement("style");
document.head.append(pageStyle);
watchEffect(() => {
  const footer = usesPlan.value ? stamp.value : printed.value;
  pageStyle.textContent = `@page {
  size: ${paper.value} ${orientation.value};
  margin: 10mm 10mm 14mm;
  @bottom-left { content: "${footer}"; font: 9pt Roboto, sans-serif; }
  @bottom-right {
    content: "${t("prints.page")} " counter(page) " / " counter(pages);
    font: 9pt Roboto, sans-serif;
  }
}`;
});

onBeforeUnmount(() => {
  window.removeEventListener("beforeprint", takeStamp);
  pageStyle.remove();
});
</script>

<style scoped>
.filter {
  min-width: 220px;
}
.paper {
  width: 100%;
  font-size: 10pt;
  line-height: 1.35;
  color: black;
}
.paper.A3 {
  font-size: 14pt;
}
.paper :deep(.q-btn) {
  display: none;
}
.paper :deep(.list) {
  width: 100%;
  border-collapse: collapse;
}
.paper :deep(.list td),
.paper :deep(.list th) {
  padding: 0.35em 0.5em;
  border-bottom: 1px solid rgb(0 0 0 / 30%);
  text-align: left;
  vertical-align: top;
}
.paper :deep(.list tr) {
  break-inside: avoid;
}
.tables {
  display: grid;
  gap: 1.2em;
}
.tables :deep(.q-card) {
  break-inside: avoid;
}
.tables :deep(table),
.tables :deep(th),
.tables :deep(td) {
  font-size: 1em;
}
.tables :deep(.q-card__section) {
  padding: 0.5em 1em;
}
.tables :deep(th),
.tables :deep(td) {
  height: auto;
  padding-block: 0.3em;
}
.tables :deep(h2) {
  font-size: 1.4em;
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
@media screen {
  .paper {
    overflow-x: auto;
  }
  .paper :deep(.sheet),
  .paper :deep(.report) {
    box-sizing: content-box;
    margin: 0 auto 16px;
    padding: 10mm;
    background: white;
    border: 1px solid rgb(0 0 0 / 16%);
  }
  .portrait :deep(.sheet),
  .portrait :deep(.report) {
    width: 190mm;
  }
  .landscape :deep(.sheet) {
    width: 277mm;
  }
  /* Auf dem Bildschirm verkleinert, damit A3 neben A4 gleich breit bleibt */
  .A3 {
    zoom: 0.707;
  }
  .A3.portrait :deep(.sheet),
  .A3.portrait :deep(.report) {
    width: 277mm;
  }
  .A3.landscape :deep(.sheet) {
    width: 400mm;
  }
}
</style>
