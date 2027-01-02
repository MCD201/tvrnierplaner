<template>
  <q-dialog
    :model-value="team !== null"
    @update:model-value="emit('close')"
    @before-show="reset"
  >
    <q-card v-if="team && facts" style="width: 520px">
      <q-card-section class="text-h6">
        {{ t("league.withdraw.title", { team: team.name }) }}
      </q-card-section>
      <q-card-section class="q-pt-none stack">
        <q-banner v-if="!store.isStarted" dense rounded class="bg-blue-1">
          {{ t("league.withdraw.beforeStart") }}
        </q-banner>
        <div>
          {{
            t("league.withdraw.played", {
              played: facts.played,
              total: facts.total
            })
          }}
        </div>
        <q-option-group v-model="kind" type="radio" :options="options" />
        <div class="text-body2 text-grey-8">
          {{ t("league.withdraw.effect") }}
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
        <q-btn
          unelevated
          no-caps
          color="negative"
          :label="t('league.withdraw.confirm')"
          @click="save"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { withdrawalFacts } from "@/domain/league/status";
import type { LeagueTeam, Withdrawal } from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

const { team } = defineProps<{ team: LeagueTeam | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useLeagueStore();

const facts = computed(
  () => store.current && team && withdrawalFacts(store.current, team.id)
);
const kind = ref<Withdrawal>("void");
const reset = () => (kind.value = facts.value?.suggestion ?? "void");

const options = computed(() =>
  (["void", "lost"] as const).map(value => ({
    value,
    label:
      t(`league.withdraw.kinds.${value}`) +
      (value === facts.value?.suggestion
        ? ` ${t("league.withdraw.suggested")}`
        : "")
  }))
);

function save() {
  const { id } = team!;
  store.change(league => {
    league.withdrawals[id] = kind.value;
  });
  emit("close");
}
</script>
