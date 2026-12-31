<template>
  <NeedsDraw v-if="groups.length === 0" />
  <div v-else class="tables">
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
      @lot="teamIds => (tie = teamIds)"
    />
    <LotDialog :team-ids="tie" @close="tie = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import GroupTable from "@/components/GroupTable.vue";
import LotDialog from "@/components/LotDialog.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import { useTournamentStore } from "@/stores/tournament";

const { t } = useI18n();
const store = useTournamentStore();
const tie = ref<string[] | null>(null);

const groups = computed(() => store.view?.groups ?? []);
const qualifiers = computed(() => {
  const format = store.current?.format;
  return format?.kind === "groupsKnockout" ? format.qualifiers : 0;
});
</script>

<style scoped>
.tables {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 520px), 1fr));
  gap: 16px;
}
</style>
