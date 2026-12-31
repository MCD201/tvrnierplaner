<template>
  <NeedsDraw v-if="!store.current?.draw" />
  <div v-else-if="columns.length === 0" class="text-center text-grey-8 q-pa-xl">
    {{ t("bracket.none") }}
  </div>
  <div v-else class="stack">
    <section>
      <h2 class="text-h6 q-mt-none q-mb-sm">{{ t("bracket.main") }}</h2>
      <div class="scroll">
        <div class="tree">
          <div v-for="column in columns" :key="column.title" class="column-box">
            <div class="text-subtitle2 q-mb-sm">{{ column.title }}</div>
            <div class="cells">
              <div v-for="(cell, i) in column.cells" :key="i" class="cell">
                <BracketMatch
                  v-if="cell.item"
                  :item="cell.item"
                  @select="selected = cell.item.match.id"
                />
                <div v-else class="bye text-grey-7">
                  {{ cell.bye }} · {{ t("draw.bye") }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="placement.length > 0">
      <h2 class="text-h6 q-mt-none q-mb-sm">{{ t("bracket.placement") }}</h2>
      <div class="placement">
        <BracketMatch
          v-for="item in placement"
          :key="item.match.id"
          show-title
          :item="item"
          @select="selected = item.match.id"
        />
      </div>
    </section>

    <ResultDialog :match-id="selected" @close="selected = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import BracketMatch from "@/components/BracketMatch.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import ResultDialog from "@/components/ResultDialog.vue";
import { useLabels } from "@/composables/useLabels";
import type { KnockoutMatch } from "@/domain/types";
import type { MatchView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

type KnockoutView = MatchView & { match: KnockoutMatch };

const { t } = useI18n();
const store = useTournamentStore();
const { matchTitle, sideName } = useLabels();
const selected = ref<string | null>(null);

const knockout = computed(() =>
  (store.view?.matches ?? []).filter(
    (m): m is KnockoutView => m.match.phase === "knockout"
  )
);
const main = computed(() =>
  knockout.value.filter(m => m.match.bestPlace === 1)
);
const placement = computed(() =>
  knockout.value.filter(m => m.match.bestPlace !== 1)
);

/** Eine Spalte pro Runde. Fehlt ein Spiel, rückt dort jemand per Freilos weiter. */
const columns = computed(() => {
  const find = (size: number, index: number) =>
    main.value.find(m => m.match.size === size && m.match.index === index);
  const sizes = [...new Set(main.value.map(m => m.match.size))].toSorted(
    (a, b) => b - a
  );
  return sizes.map(size => ({
    title: matchTitle(main.value.find(m => m.match.size === size)!.match),
    cells: Array.from({ length: size / 2 }, (_, index) => {
      const next = find(size / 2, index >> 1);
      return {
        item: find(size, index),
        bye: next ? sideName(next, index % 2 === 0 ? 0 : 1) : ""
      };
    })
  }));
});
</script>

<style scoped>
.scroll {
  overflow-x: auto;
}
.tree {
  display: flex;
  gap: 32px;
  min-width: max-content;
}
.column-box {
  display: flex;
  flex-direction: column;
  width: 240px;
}
.cells {
  flex: 1;
  display: flex;
  flex-direction: column;
}
/* Jede Runde füllt dieselbe Höhe, so steht ein Spiel mittig vor seinem nächsten */
.cell {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  padding: 6px 0;
}
.cell > * {
  width: 100%;
}
.bye {
  padding: 6px 10px;
  border: 1px dashed rgb(0 0 0 / 24%);
  border-radius: 4px;
}
.column-box:not(:last-child) .cell::after {
  content: "";
  position: absolute;
  left: 100%;
  width: 16px;
  height: 50%;
  border-right: 1px solid rgb(0 0 0 / 30%);
}
.column-box:not(:last-child) .cell:nth-child(odd)::after {
  top: 50%;
  border-top: 1px solid rgb(0 0 0 / 30%);
}
.column-box:not(:last-child) .cell:nth-child(even)::after {
  bottom: 50%;
  border-bottom: 1px solid rgb(0 0 0 / 30%);
}
.column-box:not(:first-child) .cell::before {
  content: "";
  position: absolute;
  right: 100%;
  top: 50%;
  width: 16px;
  border-top: 1px solid rgb(0 0 0 / 30%);
}
.placement {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
</style>
