<template>
  <q-card flat bordered>
    <q-card-section>
      <h2 class="text-h6 q-my-none">{{ t("summary.heading") }}</h2>
    </q-card-section>
    <q-card-section v-if="problems.length > 0" class="q-pt-none q-gutter-y-sm">
      <q-banner
        v-for="problem in problems"
        :key="problem"
        dense
        rounded
        class="bg-red-1 text-negative"
      >
        {{ problem }}
      </q-banner>
    </q-card-section>
    <q-list v-if="facts" class="q-pb-sm">
      <q-item v-for="[name, value] in facts" :key="name">
        <q-item-section>{{ name }}</q-item-section>
        <q-item-section side class="text-subtitle1 text-black numbers">
          {{ value }}
        </q-item-section>
      </q-item>
    </q-list>
    <q-card-section v-if="facts" class="q-pt-none text-caption text-grey-8">
      <div v-if="!tournament.plan">
        {{
          t("summary.endHint", { start: formatTime(tournament.days[0]!.from) })
        }}
      </div>
      <div v-if="end && end.overtime > 0" class="text-negative">
        {{
          t("summary.tooLong", {
            duration: duration(end.overtime),
            end: formatTime(tournament.days.at(-1)!.to)
          })
        }}
      </div>
      <div v-if="courts < tournament.courts" class="q-mt-xs">
        {{
          t("summary.courtsLimited", {
            n: tournament.courts,
            teams: tournament.teams.length
          })
        }}
      </div>
    </q-card-section>
    <q-card-section class="q-pt-none">
      <slot :ready="problems.length === 0" />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import { checkFormat, checkTeams, createDraw } from "@/domain/draw";
import { matchesPerTeam, usableCourts } from "@/domain/estimate";
import { estimatePlan, summarizePlan } from "@/domain/plan";
import { formatTime } from "@/domain/time";
import type { Tournament } from "@/domain/types";

const { tournament } = defineProps<{ tournament: Tournament }>();
const { t, n } = useI18n();
const { duration, dayTime } = useLabels();

const formatIssues = computed(() =>
  checkFormat(tournament.format, tournament.teams.length)
);
const problems = computed(() => [
  ...checkTeams(tournament.teams).map(issue => t(`teams.issues.${issue}`)),
  ...formatIssues.value.map(issue => t(`format.issues.${issue}`))
]);
const courts = computed(() =>
  usableCourts(tournament.courts, tournament.teams.length)
);

/** Vor der Auslosung mit einer beliebigen Verteilung, das ändert die Zahlen nicht */
const draw = computed(() => {
  if (formatIssues.value.length > 0) return null;
  return (
    tournament.draw ?? createDraw(tournament.teams, tournament.format, () => 0)
  );
});
const end = computed(() => {
  if (!draw.value) return null;
  return tournament.plan
    ? summarizePlan(tournament)
    : estimatePlan({ ...tournament, draw: draw.value });
});

const facts = computed(() => {
  if (!draw.value || !end.value) return null;
  const { min, max } = matchesPerTeam(draw.value);
  const { last } = end.value;
  return [
    [t("summary.matches"), n(draw.value.matches.length)],
    [
      t("summary.perTeam"),
      min === max ? n(min) : t("summary.range", { min, max })
    ],
    [t("summary.courts"), n(courts.value)],
    [
      tournament.plan ? t("summary.endPlanned") : t("summary.end"),
      dayTime(last.day, last.minute)
    ]
  ] as const;
});
</script>
