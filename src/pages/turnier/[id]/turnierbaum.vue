<template>
  <NeedsDraw v-if="!store.current?.draw" />
  <div
    v-else-if="!hasKnockoutPhase(store.current.format)"
    class="text-center text-grey-8 q-pa-xl"
  >
    {{ t("bracket.none") }}
  </div>
  <template v-else>
    <BracketTree @select="matchId => (selected = matchId)" />
    <ResultDialog :match-id="selected" @close="selected = null" />
  </template>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";

import BracketTree from "@/components/BracketTree.vue";
import NeedsDraw from "@/components/NeedsDraw.vue";
import ResultDialog from "@/components/ResultDialog.vue";
import { hasKnockoutPhase } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

const { t } = useI18n();
const store = useTournamentStore();
const selected = ref<string | null>(null);
</script>
