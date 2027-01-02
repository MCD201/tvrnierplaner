<template>
  <div class="course" :class="{ mini }" :style="{ '--rows': count }">
    <div v-if="!mini" class="places numbers" aria-hidden="true">
      <span v-for="n in count" :key="n">{{ n }}</span>
    </div>
    <div class="plot">
      <!-- Die Breite passt sich an, Linien und Punkte behalten ihre Form -->
      <svg
        :viewBox="`0 0 100 ${count}`"
        preserveAspectRatio="none"
        role="img"
        :aria-label="label"
        @pointermove="point"
        @pointerleave="hover = null"
        @click="hover && emit('select', hover.teamId)"
      >
        <line
          v-for="n in mini ? [1, count] : count"
          :key="n"
          class="grid"
          x1="0"
          x2="100"
          :y1="n - 0.5"
          :y2="n - 0.5"
        />
        <polyline
          v-for="team in others"
          :key="team.teamId"
          class="line"
          :points="pathOf(team.lines)"
        />
        <g v-if="active">
          <polyline class="line ring" :points="pathOf(active.lines)" />
          <polyline class="line active" :points="pathOf(active.lines)" />
          <template v-if="!mini || course.rounds.length === 1">
            <!-- Strich ohne Länge mit runden Enden gibt einen runden Punkt -->
            <line
              v-for="(line, i) in active.lines"
              :key="i"
              class="dot"
              :x1="x(i)"
              :x2="x(i)"
              :y1="line - 0.5"
              :y2="line - 0.5"
            />
          </template>
        </g>
      </svg>
      <div
        v-if="hover && active"
        class="tip"
        :class="{ left: x(hover.round) > 60 }"
        :style="{
          left: `${x(hover.round)}%`,
          top: `${((active.lines[hover.round]! - 0.5) / count) * 100}%`
        }"
      >
        <strong>{{
          t("league.stats.course.place", { n: active.ranks[hover.round]! })
        }}</strong>
        {{ teamName(active.teamId) }}<br />
        {{ t("league.stats.course.after", { n: course.rounds[hover.round]! }) }}
      </div>
    </div>
    <div v-if="!mini" class="names">
      <button
        v-for="team in byLastLine"
        :key="team.teamId"
        type="button"
        :class="{ active: team.teamId === active?.teamId }"
        :title="teamName(team.teamId)"
        :aria-pressed="team.teamId === selected"
        @click="emit('select', team.teamId)"
        @pointerenter="named = team.teamId"
        @pointerleave="named = null"
      >
        {{ teamName(team.teamId) }}
      </button>
    </div>
    <div v-if="!mini" class="rounds numbers" aria-hidden="true">
      <span v-for="i in labelled" :key="i" :style="{ left: `${x(i)}%` }">{{
        course.rounds[i]
      }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { Course } from "@/domain/league/stats";

/**
 * Plätze nach jedem Spieltag. Bis zu 24 Teams lassen sich nicht mit Farben
 * unterscheiden, deshalb ist immer eines hervorgehoben und die übrigen grau.
 */
const { course, selected, mini } = defineProps<{
  course: Course;
  selected: string | null;
  /** Klein, ohne Beschriftung und Bedienung */
  mini?: boolean;
}>();
const emit = defineEmits<{ select: [teamId: string] }>();
const { t } = useI18n();
const { teamName } = useLeagueLabels();

const count = computed(() => course.teams.length);
const last = computed(() => course.rounds.length - 1);
/** Etwas Rand, damit Punkte nicht abgeschnitten werden */
const x = (round: number) =>
  last.value === 0 ? 50 : 2 + (round / last.value) * 96;
const pathOf = (lines: readonly number[]) =>
  lines.map((line, i) => `${x(i)},${line - 0.5}`).join(" ");

const hover = ref<{ teamId: string; round: number } | null>(null);
const named = ref<string | null>(null);
const active = computed(() => {
  const teamId = hover.value?.teamId ?? named.value ?? selected;
  return course.teams.find(team => team.teamId === teamId);
});
const others = computed(() => course.teams.filter(x => x !== active.value));
const byLastLine = computed(() =>
  course.teams.toSorted((a, b) => a.lines.at(-1)! - b.lines.at(-1)!)
);
/** Höchstens etwa zwölf Spieltage beschriften, der letzte ist immer dabei */
const labelled = computed(() => {
  const step = Math.ceil(course.rounds.length / 12);
  return [...course.rounds.keys()].filter(i => (last.value - i) % step === 0);
});
const label = computed(() =>
  active.value
    ? t("league.stats.course.label", {
        team: teamName(active.value.teamId),
        places: active.value.ranks.join(", ")
      })
    : t("league.stats.course.heading")
);

function point(event: PointerEvent) {
  if (mini) return;
  const box = (event.currentTarget as SVGElement).getBoundingClientRect();
  const at = ((event.clientX - box.left) / box.width) * 100;
  const row = Math.ceil(((event.clientY - box.top) / box.height) * count.value);
  const round = Math.min(
    last.value,
    Math.max(0, Math.round(((at - 2) / 96) * last.value))
  );
  const line = Math.min(count.value, Math.max(1, row));
  const team = course.teams.find(x => x.lines[round] === line);
  hover.value = team ? { teamId: team.teamId, round } : null;
}
</script>

<style scoped>
.course {
  --row: 26px;
  display: grid;
  grid-template-columns: 24px 1fr minmax(90px, 170px);
  column-gap: 8px;
}
.course.mini {
  --row: clamp(3px, calc(6em / var(--rows)), 0.7em);
  display: block;
}
.plot {
  position: relative;
  height: calc(var(--row) * var(--rows));
}
svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.course:not(.mini) svg {
  cursor: pointer;
}
svg * {
  vector-effect: non-scaling-stroke;
}
.grid {
  stroke: #eceff1;
  stroke-width: 1;
}
.line {
  fill: none;
  stroke: #c3cad0;
  stroke-width: 1.5;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.line.ring {
  stroke: white;
  stroke-width: 6;
}
.line.active {
  stroke: var(--q-primary);
  stroke-width: 2.5;
}
.mini .line {
  stroke-width: 0.75;
}
.mini .line.ring {
  stroke-width: 3.5;
}
.mini .line.active {
  stroke-width: 2;
}
.dot {
  stroke: var(--q-primary);
  stroke-width: 9;
  stroke-linecap: round;
}
.mini .dot {
  stroke-width: 6;
}
.places span,
.names button {
  display: block;
  width: 100%;
  height: var(--row);
  line-height: var(--row);
}
.places {
  font-size: 12px;
  text-align: right;
  color: #546e7a;
}
.names button {
  padding: 0 6px;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: inherit;
  line-height: var(--row);
  color: inherit;
  background: none;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.names button.active {
  font-weight: 700;
  background: #e3edf6;
}
.rounds {
  position: relative;
  grid-column: 2;
  height: 22px;
  font-size: 12px;
  color: #546e7a;
}
.rounds span {
  position: absolute;
  top: 4px;
  transform: translateX(-50%);
}
.tip {
  position: absolute;
  z-index: 1;
  padding: 6px 10px;
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
  background: white;
  border-radius: 4px;
  box-shadow: 0 1px 6px rgb(0 0 0 / 35%);
  transform: translate(14px, -50%);
}
.tip.left {
  transform: translate(calc(-100% - 14px), -50%);
}
@media print {
  .line,
  .dot {
    print-color-adjust: exact;
  }
}
</style>
