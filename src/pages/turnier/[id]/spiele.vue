<template>
  <NeedsDraw v-if="matches.length === 0" />
  <div v-else class="stack">
    <q-banner v-if="conflicts.length > 0" rounded class="bg-amber-2">
      {{
        t(
          "matches.conflictBanner",
          { list: matchList(conflicts) },
          conflicts.length
        )
      }}
    </q-banner>

    <SwissPanel />
    <LivePanel />
    <div class="row items-center q-gutter-sm">
      <q-btn-toggle
        v-model="filter"
        no-caps
        unelevated
        toggle-color="primary"
        color="white"
        text-color="primary"
        :options="filters"
      />
      <q-input
        v-model="search"
        dense
        outlined
        clearable
        bg-color="white"
        class="col-grow col-sm-auto"
        :label="t('matches.search')"
      >
        <template #prepend><q-icon name="search" /></template>
      </q-input>
      <q-space />
      <span class="text-grey-8 numbers">
        {{ t("matches.progress", { played, total }) }}
      </span>
    </div>
    <q-linear-progress :value="total ? played / total : 1" rounded />

    <div v-if="rounds.length === 0" class="text-center text-grey-8 q-pa-xl">
      {{
        filter === "open" && !search
          ? t("matches.noneOpen")
          : t("matches.noneFound")
      }}
    </div>
    <q-card v-for="round in rounds" :key="round.title" flat bordered>
      <q-card-section
        v-if="round.title"
        class="text-subtitle1 text-weight-medium q-pb-sm"
      >
        {{ round.title }}
      </q-card-section>
      <q-list separator>
        <MatchRow
          v-for="item in round.items"
          :key="item.match.id"
          :item="item"
          @select="selected = item.match.id"
        />
      </q-list>
    </q-card>

    <ResultDialog :match-id="selected" @close="selected = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import LivePanel from "@/components/LivePanel.vue";
import MatchRow from "@/components/MatchRow.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import ResultDialog from "@/components/ResultDialog.vue";
import SwissPanel from "@/components/SwissPanel.vue";
import { useLabels } from "@/composables/useLabels";
import { plannedMatches } from "@/domain/plan";
import { hasKnockoutPhase } from "@/domain/types";
import type { MatchView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

const { t } = useI18n();
const store = useTournamentStore();
const { sideName, matchList, dayName } = useLabels();

const filter = ref<"open" | "played" | "all">("open");
const search = ref<string | null>("");
const selected = ref<string | null>(null);

const filters = (["open", "played", "all"] as const).map(value => ({
  value,
  label: t(`matches.${value}`)
}));

const entries = computed(() => store.current?.plan?.entries);
/** Mit Zeitplan nach Uhrzeit, sonst in der Reihenfolge der Auslosung */
const matches = computed(() => {
  const all = store.view?.matches ?? [];
  const tournament = store.current;
  if (!tournament?.plan) return all;
  const order = new Map(
    plannedMatches(tournament).map(({ match }, i) => [match.id, i])
  );
  const position = (item: MatchView) => order.get(item.match.id) ?? Infinity;
  return all.toSorted((a, b) => position(a) - position(b));
});
const conflicts = computed(() => store.view?.conflicts ?? []);
/** Auch entfallene Spiele sind erledigt */
const isPlayed = (item: MatchView) => item.status !== "open";
const total = computed(
  () =>
    matches.value.filter(m => m.status === "open" || m.status === "played")
      .length
);
const played = computed(
  () => matches.value.filter(m => m.status === "played").length
);

const visible = computed(() => {
  const text = search.value?.trim().toLocaleLowerCase("de") ?? "";
  return matches.value.filter(item => {
    if (
      filter.value !== "all" &&
      isPlayed(item) !== (filter.value === "played")
    )
      return false;
    return (
      String(item.match.number) === text ||
      ([0, 1] as const).some(side =>
        sideName(item, side).toLocaleLowerCase("de").includes(text)
      )
    );
  });
});

/** Mit Zeitplan nach Tagen, sonst nach Runden */
function titleOf({ match }: MatchView): string {
  const entry = entries.value?.[match.id];
  const days = store.current?.days ?? [];
  if (entry) {
    const isOnlyDay = days.length === 1 && !days[0]!.date && entry.day === 0;
    return isOnlyDay ? "" : dayName(entry.day);
  }
  const key =
    match.phase === "knockout"
      ? "match.knockoutPhase"
      : store.current && !hasKnockoutPhase(store.current.format)
        ? "match.onlyRound"
        : "match.groupPhase";
  return t(key, { n: match.round });
}

const rounds = computed(() => {
  const result: { title: string; items: MatchView[] }[] = [];
  for (const item of visible.value) {
    const title = titleOf(item);
    const last = result.at(-1);
    if (last?.title === title) last.items.push(item);
    else result.push({ title, items: [item] });
  }
  return result;
});
</script>
