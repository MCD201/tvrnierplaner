<template>
  <div class="rules">
    <section v-for="section in sections" :key="section.title">
      <h3>{{ section.title }}</h3>
      <ul>
        <li v-for="line in section.lines" :key="line">{{ line }}</li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import { useModeText } from "@/composables/useModeText";
import { summarizePlan } from "@/domain/plan";
import { formatTime } from "@/domain/time";
import { KO_STAGES, type PlayMode, type Tournament } from "@/domain/types";
import { koStage } from "@/domain/view";

/** Regelblatt aus den Einstellungen des Turniers */
const { tournament } = defineProps<{ tournament: Tournament }>();
const { t, n } = useI18n();
const { dayName } = useLabels();
const { describe } = useModeText();

const hasGroups = computed(() => tournament.format.kind !== "knockout");
const hasKnockout = computed(() => tournament.format.kind !== "roundRobin");

const formatLines = computed(() => {
  const { kind, legs, groupCount, qualifiers, placement } = tournament.format;
  const teams = tournament.teams.length;
  const lines = [
    tournament.courts === 1
      ? t("rules.oneCourt", { teams })
      : t("rules.teams", { teams, courts: tournament.courts })
  ];
  if (kind === "roundRobin")
    lines.push(t(legs === 2 ? "rules.roundRobinTwice" : "rules.roundRobin"));
  if (kind === "groupsKnockout")
    lines.push(
      t(legs === 2 ? "rules.groupsTwice" : "rules.groups", { n: groupCount }),
      t("rules.qualifiers", qualifiers)
    );
  if (kind === "knockout") lines.push(t("rules.knockout"));
  if (hasKnockout.value) lines.push(t(`rules.placements.${placement}`));
  return lines;
});

const timeLines = computed(() =>
  tournament.days.map((day, i) => {
    const pauses = day.breaks
      .toSorted((a, b) => a.from - b.from)
      .map(({ from, to }) =>
        t("rules.pauseRange", { from: formatTime(from), to: formatTime(to) })
      );
    return [
      t("rules.day", { day: dayName(i), from: formatTime(day.from) }),
      ...(pauses.length > 0
        ? [t("rules.pauses", { list: pauses.join(", ") })]
        : [])
    ].join(" ");
  })
);

const modeLines = computed(() => {
  const line = (name: string, mode: PlayMode, mustDecide: boolean) =>
    `${name}: ${describe(mode, mustDecide)}. ${t("rules.pace", { minutes: mode.minutes })}.`;
  const played = new Set(
    tournament.draw?.matches.flatMap(m =>
      m.phase === "knockout" ? (koStage(m) ?? []) : []
    )
  );
  return [
    ...(hasGroups.value
      ? [
          line(
            hasKnockout.value ? t("format.groupMode") : t("rules.everyMatch"),
            tournament.groupMode,
            false
          )
        ]
      : []),
    ...(hasKnockout.value
      ? [line(t("format.knockoutMode"), tournament.knockoutMode, true)]
      : []),
    ...KO_STAGES.flatMap(stage => {
      const mode = tournament.stageModes[stage];
      return mode && hasKnockout.value && (played.has(stage) || !played.size)
        ? [line(t(`match.stages.${stage}`), mode, true)]
        : [];
    })
  ];
});

const tableLines = computed(() => {
  const { order, ...points } = tournament.tableRules;
  const shown = Object.fromEntries(
    Object.entries(points).map(([key, value]) => [key, n(value)])
  );
  return [
    tournament.groupMode.kind === "bestOf"
      ? t("rules.pointsPerMatch", shown)
      : t("rules.pointsPerSet", { win: shown.setWin, draw: shown.setDraw }),
    t("rules.order", {
      list: order.map(key => t(`format.criteria.${key}`)).join(", ")
    })
  ];
});

const refereeLines = computed(() => {
  const duties = summarizePlan(tournament)?.duties;
  return [
    t("rules.refereesText"),
    ...(duties
      ? [
          duties.min === duties.max
            ? t("rules.refereesCount", duties.min)
            : t("rules.refereesRange", { min: duties.min, max: duties.max })
        ]
      : []),
    t("rules.refereesReport")
  ];
});

const sections = computed(() => [
  { title: t("rules.format"), lines: formatLines.value },
  { title: t("rules.times"), lines: timeLines.value },
  { title: t("rules.modeHeading"), lines: modeLines.value },
  ...(hasGroups.value
    ? [{ title: t("rules.table"), lines: tableLines.value }]
    : []),
  ...(tournament.teams.length > 2
    ? [{ title: t("rules.referees"), lines: refereeLines.value }]
    : [])
]);
</script>

<style scoped>
.rules {
  font-size: 1.25em;
}
section {
  break-inside: avoid;
}
h3 {
  margin: 1em 0 0.2em;
  font-size: 1.2em;
  font-weight: 700;
  line-height: 1.3;
}
ul {
  margin: 0;
  padding-left: 1.2em;
}
li {
  margin-bottom: 0.25em;
}
</style>
