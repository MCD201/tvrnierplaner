<template>
  <table
    class="plan-grid"
    :class="{ editable, long: !editable && rows.length > 14 }"
    :style="{ '--courts': courts }"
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
                :class="[
                  toneOf(match),
                  {
                    flagged: flagged?.has(match.id),
                    cancelled: !!noteOf(match.id),
                    faded: team && !concerns(match.id, entry.referee)
                  }
                ]"
                :draggable="editable ? 'true' : undefined"
                @click="editable && emit('select', match.id)"
                @dragstart="start($event, match.id)"
                @dragend="stop"
              >
                <template v-if="editable">
                  <span class="head">
                    <span class="tag">{{ matchTitle(match) }}</span>
                    <span class="caption">
                      <q-icon v-if="flagged?.has(match.id)" name="warning" />
                      {{ t("match.number", { n: match.number }) }}
                    </span>
                  </span>
                  <span class="names">
                    <span
                      v-for="side in sides"
                      :key="side"
                      class="side"
                      :class="{ mine: isMine(match.id, side) }"
                    >
                      <span
                        :class="{ open: !views.get(match.id)!.teamIds[side] }"
                      >
                        {{ sideName(views.get(match.id)!, side) }}
                      </span>
                      <span v-if="setsOf(match.id)" class="numbers">
                        {{ setsOf(match.id)![side] }}
                      </span>
                    </span>
                  </span>
                  <span v-if="noteOf(match.id)" class="referee">
                    {{ noteOf(match.id) }}
                  </span>
                  <span
                    v-if="entry.referee && !noteOf(match.id)"
                    class="referee"
                  >
                    <q-icon name="sports" class="q-mr-xs" />
                    <span :class="{ mine: isReferee(entry.referee) }">
                      {{
                        t("plan.referee", { team: placeName(entry.referee) })
                      }}
                    </span>
                  </span>
                </template>
                <template v-else>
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
                  <span v-if="noteOf(match.id)" class="caption">
                    {{ noteOf(match.id) }}
                  </span>
                  <span
                    v-if="entry.referee && !noteOf(match.id)"
                    class="caption"
                  >
                    {{ t("plan.referee", { team: placeName(entry.referee) }) }}
                  </span>
                </template>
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
import { tally } from "@/domain/result";
import { planGrid, type GridCell } from "@/domain/schedule";
import { formatTime } from "@/domain/time";
import type { Match, Slot } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

/** Zeitplan eines Spieltags, auf dem Bildschirm bearbeitbar und zum Drucken */
const { day, editable, team } = defineProps<{
  day: number;
  editable?: boolean;
  /** Spiele, an denen etwas nicht passt */
  flagged?: ReadonlySet<string>;
  /** Dieses Team hervorheben, alles andere tritt zurück */
  team?: string | null;
}>();
const emit = defineEmits<{
  select: [matchId: string];
  move: [matchId: string, place: Place];
  swap: [matchId: string, otherId: string];
}>();
const { t } = useI18n();
const store = useTournamentStore();
const { sideName, placeName, matchTitle, setScore, statusText } = useLabels();

const rows = computed(() =>
  store.current ? planGrid(store.current, day, editable) : []
);
const courts = computed(
  () => rows.value.find(row => !row.pause)?.cells.length ?? 0
);
const views = computed(
  () => new Map(store.view?.matches.map(m => [m.match.id, m]))
);
const sides = [0, 1] as const;

function setsOf(matchId: string) {
  const result = store.current?.results[matchId];
  return result && tally(result.sets).sets;
}

/** Farbe je Gruppe, damit zusammengehörige Spiele auffallen */
function toneOf(match: Match) {
  if (match.phase !== "group") return match.bestPlace === 1 ? "main" : "";
  const index =
    store.current?.draw?.groups.findIndex(g => g.id === match.groupId) ?? 0;
  return `tone-${index % 8}`;
}

const isMine = (matchId: string, side: 0 | 1) =>
  !!team && views.value.get(matchId)?.teamIds[side] === team;
const isReferee = (slot: Slot | null) =>
  !!team && !!slot && store.view?.resolve(slot) === team;
const concerns = (matchId: string, referee: Slot | null) =>
  isMine(matchId, 0) || isMine(matchId, 1) || isReferee(referee);

const noteOf = (matchId: string) => {
  const item = views.value.get(matchId);
  return item ? statusText(item) : "";
};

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
  min-width: calc(72px + var(--courts) * 150px);
  border-collapse: separate;
  border-spacing: 0;
}
/* Felder und Uhrzeiten bleiben beim Scrollen stehen */
.editable thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: #fff;
}
.editable .time {
  position: sticky;
  left: 0;
  z-index: 1;
  background: #fff;
}
.editable thead .time {
  z-index: 3;
}
.editable td,
.editable th {
  border-width: 0 0 1px;
  padding: 6px;
}
.editable thead th {
  font-size: 1.1em;
  text-align: center;
}
.editable .time {
  width: 72px;
  font-size: 1.15em;
  font-weight: 700;
  text-align: right;
}
.editable tbody .time {
  padding-top: 14px;
}
.editable .plan-match {
  --tone: #546e7a;
  height: 100%;
  gap: 2px;
  padding: 6px 8px;
  cursor: grab;
  background: #fff;
  border: 1px solid rgb(0 0 0 / 18%);
  border-left: 6px solid var(--tone);
  border-radius: 6px;
}
.editable .plan-match:hover {
  border-color: var(--q-primary);
}
.editable .plan-match.flagged {
  background: #fff3cd;
}
.editable .main {
  --tone: #212121;
}
.tone-0 {
  --tone: #1565c0 !important;
}
.tone-1 {
  --tone: #c75300 !important;
}
.tone-2 {
  --tone: #2e7d32 !important;
}
.tone-3 {
  --tone: #8e24aa !important;
}
.tone-4 {
  --tone: #00796b !important;
}
.tone-5 {
  --tone: #c2185b !important;
}
.tone-6 {
  --tone: #6d4c41 !important;
}
.tone-7 {
  --tone: #5e6b00 !important;
}
.head,
.side {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.tag {
  font-size: 0.9em;
  font-weight: 700;
  color: var(--tone);
}
.editable .names {
  display: flex;
  flex-direction: column;
  font-size: 1.15em;
}
/* Lange Namen brechen um, die Linie hält die beiden Teams auseinander */
.side + .side {
  border-top: 1px solid rgb(0 0 0 / 12%);
}
.side {
  padding: 1px 0;
  line-height: 1.25;
}
.head .caption {
  white-space: nowrap;
}
.open {
  font-weight: 400;
  color: rgb(0 0 0 / 75%);
}
.cancelled .names {
  text-decoration: line-through;
}
.referee {
  color: rgb(0 0 0 / 70%);
}
.mine {
  font-weight: 700;
  background: #ffe082;
  border-radius: 3px;
}
.faded {
  opacity: 0.35;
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
