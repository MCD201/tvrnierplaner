<template>
  <table
    class="plan-grid"
    :class="{ editable, long: !editable && rows.length > 14 }"
  >
    <thead>
      <tr>
        <th class="time">{{ t("plan.time") }}</th>
        <th v-for="court in courts" :key="court">
          {{ t("plan.court", { n: court }) }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.start">
        <th class="time numbers" scope="row">{{ formatTime(row.start) }}</th>
        <td v-if="row.pause" :colspan="courts" class="pause">
          {{
            t("plan.pause", {
              from: formatTime(row.pause.from),
              to: formatTime(row.pause.to)
            })
          }}
        </td>
        <template v-else>
          <template v-for="(cell, i) in row.cells" :key="i">
            <td
              v-if="cell"
              :rowspan="cell.span"
              :class="{ target: over === `${row.start}|${i}` }"
              @dragover="allowDrop($event, `${row.start}|${i}`)"
              @dragleave="over = ''"
              @drop.prevent="
                drop(cell, { day, start: row.start, court: i + 1 })
              "
            >
              <component
                :is="editable ? 'button' : 'div'"
                v-for="{ match, entry } in cell.items"
                :key="match.id"
                class="plan-match"
                :class="{ flagged: flagged?.has(match.id) }"
                :draggable="editable ? 'true' : undefined"
                @click="editable && emit('select', match.id)"
                @dragstart="start($event, match.id)"
                @dragend="stop"
              >
                <span class="caption">
                  {{ t("match.number", { n: match.number }) }} ·
                  {{ matchTitle(match) }}
                  <template v-if="scoreOf(match.id)">
                    · {{ scoreOf(match.id) }}
                  </template>
                  <q-icon v-if="flagged?.has(match.id)" name="warning" />
                </span>
                <span class="names">
                  {{ sideName(views.get(match.id)!, 0) }}
                  <span class="versus">{{ t("match.versus") }}</span>
                  {{ sideName(views.get(match.id)!, 1) }}
                </span>
                <span v-if="entry.referee" class="caption">
                  {{ t("plan.referee", { team: placeName(entry.referee) }) }}
                </span>
              </component>
            </td>
          </template>
        </template>
      </tr>
    </tbody>
  </table>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import type { Place } from "@/domain/plan";
import { planGrid, type GridCell } from "@/domain/schedule";
import { formatTime } from "@/domain/time";
import { useTournamentStore } from "@/stores/tournament";

/** Zeitplan eines Spieltags, auf dem Bildschirm bearbeitbar und zum Drucken */
const { day, editable } = defineProps<{
  day: number;
  editable?: boolean;
  /** Spiele, an denen etwas nicht passt */
  flagged?: ReadonlySet<string>;
}>();
const emit = defineEmits<{
  select: [matchId: string];
  move: [matchId: string, place: Place];
  swap: [matchId: string, otherId: string];
}>();
const { t } = useI18n();
const store = useTournamentStore();
const { sideName, placeName, matchTitle, setScore } = useLabels();

const rows = computed(() =>
  store.current ? planGrid(store.current, day, editable) : []
);
const courts = computed(
  () => rows.value.find(row => !row.pause)?.cells.length ?? 0
);
const views = computed(
  () => new Map(store.view?.matches.map(m => [m.match.id, m]))
);
function scoreOf(matchId: string) {
  const result = store.current?.results[matchId];
  return result && setScore(result);
}

const dragged = ref<string | null>(null);
/** Zelle unter dem gezogenen Spiel */
const over = ref("");

function start(event: DragEvent, matchId: string) {
  dragged.value = matchId;
  event.dataTransfer?.setData("text/plain", matchId);
}

function stop() {
  dragged.value = null;
  over.value = "";
}

function allowDrop(event: DragEvent, cell: string) {
  if (!dragged.value) return;
  event.preventDefault();
  over.value = cell;
}

function drop(cell: GridCell, place: Place) {
  const matchId = dragged.value;
  stop();
  if (!matchId || cell.items.some(p => p.match.id === matchId)) return;
  const other = cell.items[0];
  if (other) emit("swap", matchId, other.match.id);
  else emit("move", matchId, place);
}
</script>

<style scoped>
.plan-grid {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
th,
td {
  border: 1px solid rgb(0 0 0 / 20%);
  padding: 0.3em;
  vertical-align: top;
}
th {
  font-weight: 500;
}
.time {
  width: 4.5em;
  text-align: right;
}
.pause {
  text-align: center;
  color: rgb(0 0 0 / 65%);
}
.plan-match {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 0.2em 0.4em;
  font: inherit;
  line-height: 1.35;
  text-align: left;
  color: inherit;
  background: none;
  border: 1px solid transparent;
  border-radius: 4px;
  overflow-wrap: anywhere;
}
.plan-match + .plan-match {
  margin-top: 0.3em;
}
.caption {
  font-size: 0.85em;
  color: rgb(0 0 0 / 65%);
}
.names {
  font-weight: 500;
}
.versus {
  font-weight: 400;
  color: rgb(0 0 0 / 65%);
}
.flagged {
  border-color: var(--q-warning);
  background: rgb(255 193 7 / 15%);
}
/* Gedruckt soll ein ganzer Tag möglichst auf eine Seite passen */
.plan-grid:not(.editable) td,
.plan-grid:not(.editable) th {
  padding: 0.15em 0.3em;
}
.long {
  font-size: 0.9em;
}
.plan-grid:not(.editable) .plan-match {
  padding: 0;
  line-height: 1.2;
}
.editable {
  min-width: max-content;
}
.editable th:not(.time) {
  width: 230px;
}
.editable .plan-match {
  cursor: grab;
}
.editable .plan-match:hover {
  border-color: var(--q-primary);
}
.target {
  background: rgb(25 118 210 / 15%);
}
@media print {
  thead {
    display: table-header-group;
  }
  tr {
    break-inside: avoid;
  }
}
</style>
