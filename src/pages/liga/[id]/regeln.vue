<template>
  <div v-if="league" class="stack narrow">
    <q-banner v-if="store.hasResults" rounded class="bg-blue-1">
      {{ t("league.rules.locked") }}
    </q-banner>
    <q-card flat bordered>
      <q-card-section class="stack">
        <h2 class="text-h6 q-my-none">{{ t("league.rules.mode") }}</h2>
        <div v-if="!store.hasResults">
          <SportSelect
            :model-value="league.sport"
            @update:model-value="
              sport => store.change(draft => applyLeagueSport(draft, sport))
            "
          />
          <div class="text-caption text-grey-8 q-mt-xs">
            {{ t("league.rules.sportHint") }}
          </div>
        </div>
        <PlayModeEditor
          league
          :sport="league.sport"
          :model-value="league.mode"
          :disable="store.hasResults"
          @update:model-value="
            mode => store.change(draft => applyLeagueMode(draft, mode))
          "
        />
        <div class="text-caption text-grey-8">
          {{ t("league.rules.minutesHint") }}
        </div>
      </q-card-section>
    </q-card>
    <q-card flat bordered>
      <q-card-section>
        <h2 class="text-h6 q-mt-none q-mb-sm">{{ t("league.rules.table") }}</h2>
        <TableRulesEditor
          :model-value="league.tableRules"
          :mode="league.mode"
          @update:model-value="
            rules => store.change(draft => (draft.tableRules = rules))
          "
        />
      </q-card-section>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import PlayModeEditor from "@/components/PlayModeEditor.vue";
import SportSelect from "@/components/SportSelect.vue";
import TableRulesEditor from "@/components/TableRulesEditor.vue";
import { applyLeagueMode, applyLeagueSport } from "@/domain/league/presets";
import { useLeagueStore } from "@/stores/league";

const { t } = useI18n();
const store = useLeagueStore();
const league = computed(() => store.current);
</script>

<style scoped>
.narrow {
  max-width: 800px;
}
</style>
