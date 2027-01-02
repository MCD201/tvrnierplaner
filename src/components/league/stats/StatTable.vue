<template>
  <div class="scroll">
    <table class="stat numbers">
      <thead>
        <tr v-if="groups">
          <th />
          <th
            v-for="group in groups"
            :key="group.label"
            :colspan="group.span"
            class="group"
          >
            {{ group.label }}
          </th>
        </tr>
        <tr>
          <th class="name">{{ t("tables.team") }}</th>
          <th
            v-for="(column, i) in columns"
            :key="i"
            :aria-sort="
              sorted?.column === i
                ? sorted.isDown
                  ? 'descending'
                  : 'ascending'
                : undefined
            "
          >
            <button v-if="column.sort" type="button" @click="sortBy(i)">
              {{ column.label
              }}<span aria-hidden="true" class="arrow">{{
                sorted?.column === i ? (sorted.isDown ? "▼" : "▲") : ""
              }}</span>
            </button>
            <template v-else>{{ column.label }}</template>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in ordered" :key="row.teamId">
          <td class="name" :title="teamName(row.teamId)">{{
            teamName(row.teamId)
          }}</td>
          <td v-for="(column, i) in columns" :key="i">
            <slot :name="`cell-${i}`" :row="row">{{ column.text(row) }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts" generic="Row extends { teamId: string }">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";

export interface StatColumn<R> {
  label: string;
  text: (row: R) => string;
  /** Wonach ein Klick auf die Überschrift ordnet, null steht immer unten */
  sort?: (row: R) => number | null;
  /** Kleine Werte zuerst */
  isLowFirst?: boolean;
}

/** Werte je Team, zunächst in der übergebenen Reihenfolge */
const { rows, columns } = defineProps<{
  rows: readonly Row[];
  columns: readonly StatColumn<Row>[];
  groups?: { label: string; span: number }[];
}>();
const { t } = useI18n();
const { teamName } = useLeagueLabels();

const sorted = ref<{ column: number; isDown: boolean } | null>(null);
/** Erst das Beste oben, dann umgekehrt, dann wieder wie in der Tabelle */
function sortBy(column: number) {
  const first = !columns[column]!.isLowFirst;
  if (sorted.value?.column !== column) sorted.value = { column, isDown: first };
  else if (sorted.value.isDown === first)
    sorted.value = { column, isDown: !first };
  else sorted.value = null;
}
const ordered = computed(() => {
  const by = sorted.value;
  const value = by && columns[by.column]?.sort;
  if (!value) return rows;
  return rows.toSorted((a, b) => {
    const [x, y] = [value(a), value(b)];
    if (x === null || y === null)
      return Number(x === null) - Number(y === null);
    return by.isDown ? y - x : x - y;
  });
});
</script>

<style scoped>
.scroll {
  overflow-x: auto;
}
.stat {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  padding: 5px 10px;
  text-align: right;
  white-space: nowrap;
  border-bottom: 1px solid rgb(0 0 0 / 12%);
}
th {
  font-size: 0.9em;
  font-weight: 500;
}
.group {
  text-align: center;
  border-bottom: none;
}
.name {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: left;
}
button {
  padding: 4px 0;
  font: inherit;
  color: inherit;
  background: none;
  border: none;
  cursor: pointer;
}
button:hover {
  text-decoration: underline;
}
.arrow {
  display: inline-block;
  width: 1.1em;
  font-size: 0.7em;
}
@media print {
  .arrow {
    display: none;
  }
}
</style>
