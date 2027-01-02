<template>
  <q-dialog
    :model-value="duel !== null"
    @update:model-value="emit('close')"
    @before-show="reset"
  >
    <q-card v-if="duel" style="width: 420px">
      <q-form @submit="save">
        <q-card-section>
          <div class="text-h6">{{ t("league.playoffs.deciderTitle") }}</div>
          <div class="text-body2 text-grey-8">
            {{ t("league.playoffs.deciderHint") }}
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none stack">
          <div
            v-for="side in [0, 1] as const"
            :key="side"
            class="row items-center"
          >
            <div class="col text-subtitle1">
              {{ teamName(duel.teams[side]!) }}
            </div>
            <q-input
              v-model="scores[side]"
              outlined
              dense
              maxlength="3"
              inputmode="numeric"
              input-class="text-center text-h6 numbers"
              style="width: 84px"
              :autofocus="side === 0"
              :aria-label="teamName(duel.teams[side]!)"
            />
          </div>
          <div class="text-negative" role="status">
            {{
              parsed && parsed[0] === parsed[1]
                ? t("league.playoffs.deciderTied")
                : ""
            }}
          </div>
        </q-card-section>
        <q-card-actions>
          <q-btn
            v-if="stored"
            flat
            no-caps
            color="negative"
            :label="t('app.delete')"
            @click="apply(null)"
          />
          <q-space />
          <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            :disable="!parsed || parsed[0] === parsed[1]"
            :label="t('result.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { Duel } from "@/domain/league/playoffs";
import type { SetScore } from "@/domain/types";
import { useLeagueStore } from "@/stores/league";

const { duel } = defineProps<{ duel: Duel | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useLeagueStore();
const { teamName } = useLeagueLabels();

const stored = computed(
  () => duel && store.current?.playoffs?.deciders[duel.id]
);
const scores = ref<[string, string]>(["", ""]);
function reset() {
  const [a, b] = stored.value ?? ["", ""];
  scores.value = [String(a), String(b)];
}
const parsed = computed((): SetScore | null =>
  scores.value.every(text => /^\d+$/.test(String(text).trim()))
    ? [Number(scores.value[0]), Number(scores.value[1])]
    : null
);

function apply(score: SetScore | null) {
  const { id } = duel!;
  store.change(league => {
    if (score) league.playoffs!.deciders[id] = score;
    else delete league.playoffs!.deciders[id];
  });
  emit("close");
}
const save = () => {
  if (parsed.value && parsed.value[0] !== parsed.value[1]) apply(parsed.value);
};
</script>
