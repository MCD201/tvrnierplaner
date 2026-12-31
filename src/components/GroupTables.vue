<template>
  <div class="tables">
    <GroupTable
      v-for="group in groups"
      :key="group.groupId"
      :group="group"
      :title="
        groups.length === 1
          ? t('tabs.tables')
          : t('match.group', { group: group.groupId })
      "
      :qualifiers="qualifiers"
      @lot="teamIds => emit('lot', teamIds)"
    />
    <GroupTable
      v-if="comparison"
      :group="comparison"
      :title="t('tables.comparison', { rank: comparison.rank })"
      :qualifiers="comparison.places"
      :note="isUneven ? t('tables.average') : ''"
      @lot="teamIds => emit('lot', teamIds)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import GroupTable from "@/components/GroupTable.vue";
import { useTournamentStore } from "@/stores/tournament";

/** Alle Gruppen und der Vergleich der besten Nächstplatzierten */
const emit = defineEmits<{ lot: [teamIds: string[]] }>();
const { t } = useI18n();
const store = useTournamentStore();

const groups = computed(() => store.view?.groups ?? []);
const qualifiers = computed(() => {
  const format = store.current?.format;
  return format?.kind === "groupsKnockout" ? format.qualifiers : 0;
});
const comparison = computed(() => {
  const wildcards = store.view?.wildcards;
  if (!wildcards) return null;
  const sum = (key: "played" | "total") =>
    groups.value.reduce((n, g) => n + g[key], 0);
  return { ...wildcards, played: sum("played"), total: sum("total") };
});
const isUneven = computed(
  () => new Set(store.current?.draw?.groups.map(g => g.teamIds.length)).size > 1
);
</script>

<style scoped>
.tables {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 520px), 1fr));
  gap: 16px;
}
</style>
