<template>
  <div>
    <q-btn-toggle
      :model-value="modelValue.kind"
      :options="kinds"
      :disable="disable"
      no-caps
      unelevated
      spread
      class="mode-toggle"
      toggle-color="primary"
      color="white"
      text-color="primary"
      @update:model-value="kind => emit('update:modelValue', defaultMode(kind))"
    />
    <div class="row q-col-gutter-sm q-mt-xs">
      <NumberInput
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.sets"
        :min="1"
        :max="5"
        :disable="disable"
        :label="
          modelValue.kind === 'bestOf'
            ? t('format.setsToWin')
            : t('format.sets')
        "
        @update:model-value="sets => update({ sets })"
      />
      <NumberInput
        v-if="modelValue.kind === 'timed'"
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.setMinutes"
        :min="1"
        :max="120"
        :label="t('format.setMinutes')"
        @update:model-value="setMinutes => update({ setMinutes })"
      />
      <NumberInput
        v-if="modelValue.kind !== 'timed'"
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.setTarget"
        :min="5"
        :max="50"
        :disable="disable"
        :label="t('format.setTarget')"
        @update:model-value="setTarget => update({ setTarget })"
      />
      <NumberInput
        v-if="hasDecider"
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.deciderTarget"
        :min="5"
        :max="50"
        :disable="disable"
        :label="t('format.deciderTarget')"
        @update:model-value="deciderTarget => update({ deciderTarget })"
      />
      <NumberInput
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.minutes"
        :min="5"
        :max="240"
        :label="t('format.minutes')"
        @update:model-value="minutes => update({ minutes })"
      />
    </div>
    <div v-if="setsTooLong" class="text-caption text-negative q-mt-xs">
      {{
        t("format.setsTooLong", {
          sets: modelValue.sets,
          setMinutes: modelValue.setMinutes,
          minutes: modelValue.minutes
        })
      }}
    </div>
    <div
      v-if="knockout && modelValue.kind !== 'bestOf'"
      class="text-caption text-grey-8 q-mt-xs"
    >
      {{ t(`format.tieKnockout.${modelValue.kind}`) }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import NumberInput from "@/components/NumberInput.vue";
import type { PlayMode } from "@/domain/types";
import { defaultMode } from "@/domain/volleyball";

const { modelValue, knockout } = defineProps<{
  modelValue: PlayMode;
  /** In der K.-o.-Runde muss es einen Sieger geben */
  knockout?: boolean;
  /** Takt und Satzdauer bleiben auch dann änderbar */
  disable?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [mode: PlayMode] }>();
const { t } = useI18n();

const kinds = (["timed", "fixed", "bestOf"] as const).map(value => ({
  value,
  label: t(`format.modes.${value}`)
}));

const hasDecider = computed(() =>
  modelValue.kind === "bestOf"
    ? modelValue.sets > 1
    : modelValue.kind === "fixed" && knockout
);

const setsTooLong = computed(
  () =>
    modelValue.kind === "timed" &&
    modelValue.sets * modelValue.setMinutes > modelValue.minutes
);

const update = (change: Partial<PlayMode>) =>
  emit("update:modelValue", { ...modelValue, ...change });
</script>

<style scoped>
.mode-toggle {
  border: 1px solid var(--q-primary);
}
</style>
