<template>
  <q-dialog
    :model-value="teamId !== null"
    @before-show="kind = options[0] ?? 'knockout'"
    @hide="emit('close')"
  >
    <q-card v-if="shown" style="width: 520px">
      <q-card-section class="text-h6">
        {{ t("withdraw.title", { team: teamName(shown) }) }}
      </q-card-section>
      <q-card-section class="q-pt-none stack">
        <q-banner v-if="!store.hasResults" dense rounded class="bg-blue-1">
          {{ t("withdraw.beforeStart") }}
        </q-banner>
        <q-option-group
          v-if="options.length > 1"
          v-model="kind"
          type="radio"
          :options="
            options.map(value => ({
              value,
              label: t(`withdraw.kinds.${value}`)
            }))
          "
        />
        <div v-else>
          {{
            options[0] === "lost"
              ? t("withdraw.swiss")
              : t("withdraw.kinds.knockout")
          }}
        </div>
        <div v-if="options.length > 1" class="text-body2 text-grey-8">
          {{ t("withdraw.last") }}
        </div>
        <div v-if="store.current?.plan" class="text-body2 text-grey-8">
          {{ t("withdraw.referees") }}
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
        <q-btn
          unelevated
          no-caps
          color="negative"
          :label="t('withdraw.confirm')"
          @click="save"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import { useGuardedChange } from "@/composables/useGuardedChange";
import { useLabels } from "@/composables/useLabels";
import { withdraw, withdrawalOptions } from "@/domain/live";
import type { Withdrawal } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

const { teamId } = defineProps<{ teamId: string | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useTournamentStore();
const guardedChange = useGuardedChange();
const { teamName } = useLabels();

const kind = ref<Withdrawal>("knockout");
/** Bleibt beim Ausblenden stehen */
const shown = ref<string | null>(null);
watch(
  () => teamId,
  id => id && (shown.value = id)
);
const options = computed(() =>
  shown.value && store.current
    ? withdrawalOptions(store.current, shown.value)
    : []
);

async function save() {
  const id = shown.value;
  if (!id) return;
  if (await guardedChange(draft => withdraw(draft, id, kind.value)))
    emit("close");
}
</script>
