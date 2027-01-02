<template>
  <NeedsLeaguePlan v-if="!store.current?.fixtures || !store.table" />
  <div v-else class="narrow">
    <GroupTable
      :group="store.table"
      :title="t('league.tabs.table')"
      :qualifiers="0"
      @lot="teamIds => (tie = teamIds)"
    />
    <LotDialog :team-ids="tie" @close="tie = null" @save="saveLot" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";

import GroupTable from "@/components/GroupTable.vue";
import NeedsLeaguePlan from "@/components/league/NeedsLeaguePlan.vue";
import LotDialog from "@/components/LotDialog.vue";
import { lotKey } from "@/domain/table";
import { useLeagueStore } from "@/stores/league";

const { t } = useI18n();
const store = useLeagueStore();
const tie = ref<string[] | null>(null);

function saveLot(lot: string[]) {
  store.change(draft => {
    draft.lots[lotKey(lot)] = lot;
  });
  tie.value = null;
}
</script>

<style scoped>
.narrow {
  max-width: 800px;
}
</style>
