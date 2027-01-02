<template>
  <q-card flat bordered>
    <q-card-section class="row items-center q-pb-sm">
      <div class="col names">
        <div
          v-for="(teamId, side) in duel.teams"
          :key="side"
          :class="{
            'text-weight-bold': teamId && duel.winner === teamId,
            'text-grey-7': duel.winner && duel.winner !== teamId
          }"
        >
          <template v-if="teamId">
            {{ seedOf(teamId) }}. {{ teamName(teamId) }}
          </template>
          <span v-else class="text-grey-7">
            {{ feederName(duel, side as 0 | 1) }}
          </span>
        </div>
      </div>
      <div v-if="duelScore(duel)" class="text-right">
        <div class="text-h6 numbers">{{ duelScore(duel) }}</div>
        <div class="text-caption text-grey-8">{{ duelScoreUnit(duel) }}</div>
      </div>
    </q-card-section>
    <q-card-section v-if="duel.isTied" class="q-py-sm">
      <q-banner dense rounded :class="duel.winner ? 'bg-grey-2' : 'bg-amber-2'">
        {{
          duel.winner
            ? t("league.playoffs.decided", {
                score: decider!.join(":"),
                team: teamName(duel.winner)
              })
            : t("league.playoffs.tied")
        }}
        <template #action>
          <q-btn
            no-caps
            color="primary"
            :flat="!!duel.winner"
            :unelevated="!duel.winner"
            :label="
              duel.winner
                ? t('league.playoffs.changeDecider')
                : t('league.playoffs.enterDecider')
            "
            @click="emit('decide')"
          />
        </template>
      </q-banner>
    </q-card-section>
    <q-list separator>
      <slot v-for="game in duel.games" :key="game.id" :fixture="game" />
    </q-list>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { Duel } from "@/domain/league/playoffs";
import type { Fixture } from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

const { duel } = defineProps<{ duel: Duel }>();
const emit = defineEmits<{ decide: [] }>();
defineSlots<{ default(props: { fixture: Fixture }): unknown }>();
const { t } = useI18n();
const store = useLeagueStore();
const { teamName, seedOf, feederName, duelScore, duelScoreUnit } =
  useLeagueLabels();

const decider = computed(() => store.current?.playoffs?.deciders[duel.id]);
</script>

<style scoped>
.names {
  font-size: 16px;
  line-height: 1.5;
}
</style>
