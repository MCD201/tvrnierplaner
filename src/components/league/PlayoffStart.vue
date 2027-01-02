<template>
  <q-card v-if="league && state" flat bordered>
    <q-card-section class="stack">
      <h2 class="text-h6 q-my-none">{{ t("league.playoffs.pairs") }}</h2>
      <q-banner v-if="blocker" dense rounded class="bg-amber-2">
        {{ blocker }}
      </q-banner>
      <template v-else>
        <div class="text-body2 text-grey-8">
          {{
            state.open > 0
              ? t("league.playoffs.preview", state.open)
              : t("league.playoffs.ready")
          }}
        </div>
        <ol class="pairs">
          <li v-for="[a, b] in pairs" :key="a">
            {{ a }}. {{ teamName(state.teamIds[a - 1]!) }}
            <span class="text-grey-7">{{ t("match.versus") }}</span>
            {{ b }}. {{ teamName(state.teamIds[b - 1]!) }}
          </li>
        </ol>
        <div>
          <q-btn
            unelevated
            no-caps
            size="lg"
            color="primary"
            icon="emoji_events"
            :outline="state.open > 0"
            :label="t('league.playoffs.start')"
            @click="start"
          />
        </div>
      </template>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useConfirm } from "@/composables/useConfirm";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { localDate } from "@/domain/league/dates";
import { seeding, startPlayoffs } from "@/domain/league/playoff-plan";
import { firstPairs } from "@/domain/league/playoffs";
import { isRunning } from "@/domain/league/status";
import { useLeagueStore } from "@/stores/league";

/** Paarungen nach der heutigen Tabelle und der Beginn der Play-offs */
const { t } = useI18n();
const store = useLeagueStore();
const confirm = useConfirm();
const { teamName } = useLeagueLabels();

const league = computed(() => store.current);
const size = computed(() => league.value?.playoffs?.size ?? 2);
const state = computed(() => league.value && seeding(league.value, size.value));
const pairs = computed(() => firstPairs(size.value));

const blocker = computed(() => {
  if (!league.value?.fixtures || !isRunning(league.value))
    return t("league.playoffs.noResults");
  const problem = state.value?.problem;
  if (problem === "tie" && state.value!.open > 0)
    return t("league.playoffs.openTie", state.value!.open);
  return problem ? t(`league.playoffs.${problem}`) : "";
});

async function start() {
  const { open } = state.value!;
  const sure =
    open === 0 ||
    (await confirm(
      t("league.playoffs.startTitle"),
      t("league.playoffs.startOpen", open),
      t("league.playoffs.start"),
      "primary"
    ));
  if (sure) store.change(draft => startPlayoffs(draft, localDate(new Date())));
}
</script>

<style scoped>
.pairs {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 16px;
  line-height: 1.8;
}
</style>
