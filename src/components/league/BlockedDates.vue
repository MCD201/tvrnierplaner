<template>
  <div>
    <div class="text-subtitle2">{{ title }}</div>
    <div v-if="hint" class="text-caption text-grey-8">{{ hint }}</div>
    <div v-if="modelValue.length > 0" class="q-mt-xs">
      <q-chip
        v-for="(range, i) in modelValue"
        :key="`${range.from}${range.to}`"
        removable
        color="grey-3"
        class="numbers"
        :label="rangeName(range)"
        :remove-aria-label="
          t('league.blocked.remove', { range: rangeName(range) })
        "
        @remove="
          emit(
            'update:modelValue',
            modelValue.filter((_, k) => k !== i)
          )
        "
      />
    </div>
    <div class="row q-col-gutter-sm q-mt-xs items-center">
      <DateInput
        v-model="from"
        immediate
        class="col-5"
        :label="t('league.blocked.from')"
      />
      <DateInput
        v-model="to"
        immediate
        class="col-5"
        :min="from ?? ''"
        :label="t('league.blocked.to')"
      />
      <div class="col-2">
        <q-btn
          flat
          no-caps
          dense
          color="primary"
          :disable="!range"
          :label="t('league.blocked.add')"
          @click="add"
        />
      </div>
    </div>
    <div class="text-caption text-grey-8">{{
      t("league.blocked.addHint")
    }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import DateInput from "@/components/DateInput.vue";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { DateRange } from "@/domain/league/types";

/** Sperrtermine der Liga, einer Halle oder eines Teams */
const { modelValue } = defineProps<{
  modelValue: DateRange[];
  title: string;
  hint?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [ranges: DateRange[]] }>();
const { t } = useI18n();
const { rangeName } = useLeagueLabels();

const from = ref<string | null>(null);
const to = ref<string | null>(null);
const range = computed((): DateRange | null => {
  if (!from.value) return null;
  const end = to.value ?? from.value;
  return end < from.value ? null : { from: from.value, to: end };
});

function add() {
  const next = range.value;
  if (!next) return;
  const others = modelValue.filter(
    r => r.from !== next.from || r.to !== next.to
  );
  emit(
    "update:modelValue",
    [...others, next].toSorted((a, b) => a.from.localeCompare(b.from))
  );
  from.value = null;
  to.value = null;
}

/** Ausgefüllt, aber noch nicht hinzugefügt. Dialoge übernehmen das mit. */
defineExpose({ add });
</script>
