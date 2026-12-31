<template>
  <NeedsDraw v-if="placings.length === 0" />
  <q-card v-else flat bordered>
    <q-card-section v-if="!final" class="text-grey-8">
      {{ t("ranking.preliminary") }}
    </q-card-section>
    <q-list separator>
      <q-item v-for="(placing, i) in placings" :key="i">
        <q-item-section side class="place numbers">
          {{
            placing.from === placing.to
              ? t("ranking.place", { n: placing.from })
              : t("ranking.shared", { from: placing.from, to: placing.to })
          }}
        </q-item-section>
        <q-item-section>
          <q-item-label v-if="placing.teamId" class="text-subtitle1">
            {{ teamName(placing.teamId) }}
            <span
              v-if="store.current?.withdrawals[placing.teamId]"
              class="text-grey-7"
            >
              ({{ t("withdraw.out") }})
            </span>
          </q-item-label>
          <q-item-label v-else class="text-grey-7">
            {{ t("ranking.pending") }} ({{ slotName(placing.slot) }})
          </q-item-label>
        </q-item-section>
        <q-item-section v-if="placing.from === 1 && placing.teamId" side>
          <q-chip
            icon="emoji_events"
            color="primary"
            text-color="white"
            :label="t('ranking.winner')"
          />
        </q-item-section>
      </q-item>
    </q-list>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import NeedsDraw from "@/components/NeedsDraw.vue";
import { useLabels } from "@/composables/useLabels";
import { useTournamentStore } from "@/stores/tournament";

const { t } = useI18n();
const store = useTournamentStore();
const { teamName, slotName } = useLabels();

const placings = computed(() => store.view?.placings ?? []);
const final = computed(() => placings.value.every(p => p.teamId !== null));
</script>

<style scoped>
.place {
  min-width: 110px;
}
</style>
