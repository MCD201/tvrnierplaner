<template>
  <NeedsDraw v-if="!store.view?.groups.length" />
  <div v-else class="stack">
    <SwissPanel />
    <GroupTables @lot="teamIds => (tie = teamIds)" />
    <LotDialog :team-ids="tie" @close="tie = null" @save="saveLot" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

import GroupTables from "@/components/GroupTables.vue";
import LotDialog from "@/components/LotDialog.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import SwissPanel from "@/components/SwissPanel.vue";
import { useGuardedChange } from "@/composables/useGuardedChange";
import { lotKey } from "@/domain/table";
import { useTournamentStore } from "@/stores/tournament";

const store = useTournamentStore();
const guardedChange = useGuardedChange();
const tie = ref<string[] | null>(null);

async function saveLot(lot: string[]) {
  const saved = await guardedChange(draft => {
    draft.lots[lotKey(lot)] = lot;
  });
  if (saved) tie.value = null;
}
</script>
