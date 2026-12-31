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
      <div>{{ t("summary.durationHint") }}</div>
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
import {
  estimateMinutes,
  matchesPerTeam,
  usableCourts
} from "@/domain/estimate";
import type { Tournament } from "@/domain/types";
import { matchMode } from "@/domain/view";

const { tournament } = defineProps<{ tournament: Tournament }>();
const { t, n } = useI18n();
const { duration } = useLabels();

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

const facts = computed(() => {
  if (formatIssues.value.length > 0) return null;
  // Vor der Auslosung mit einer beliebigen Verteilung rechnen, die Zahlen
  // hängen nicht davon ab, wer in welcher Gruppe ist.
  const draw =
    tournament.draw ?? createDraw(tournament.teams, tournament.format, () => 0);
  const { min, max } = matchesPerTeam(draw);
  const minutes = estimateMinutes(
    draw.matches,
    match => matchMode(tournament, match),
    courts.value
  );
  return [
    [t("summary.matches"), n(draw.matches.length)],
    [
      t("summary.perTeam"),
      min === max ? n(min) : t("summary.range", { min, max })
    ],
    [t("summary.courts"), n(courts.value)],
    [t("summary.duration"), duration(minutes)]
  ] as const;
});
</script>
