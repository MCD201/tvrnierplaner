<template>
  <NeedsDraw v-if="!store.view?.groups.length" />
  <div v-else class="stack">
    <SwissPanel />
    <GroupTables @lot="teamIds => (tie = teamIds)" />
    <LotDialog :team-ids="tie" @close="tie = null" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

import GroupTables from "@/components/GroupTables.vue";
import LotDialog from "@/components/LotDialog.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import SwissPanel from "@/components/SwissPanel.vue";
import { useTournamentStore } from "@/stores/tournament";

const store = useTournamentStore();
const tie = ref<string[] | null>(null);
</script>
