<template>
  <q-input
    outlined
    dense
    type="time"
    stack-label
    hide-bottom-space
    :label="label"
    :model-value="text"
    input-class="numbers"
    @update:model-value="type"
    @blur="commit"
    @keydown.enter.prevent="commit"
  />
</template>

<script setup lang="ts">
import { ref, watch } from "vue";

import { formatTime, parseTime } from "@/domain/time";

/** Uhrzeit in Minuten seit Mitternacht, übernimmt wie NumberInput erst am Ende */
const {
  modelValue,
  min = 0,
  immediate
} = defineProps<{
  modelValue: number;
  min?: number;
  /** Schon beim Tippen übernehmen, für Dialoge mit eigenem Speichern */
  immediate?: boolean;
  label: string;
}>();
const emit = defineEmits<{ "update:modelValue": [minute: number] }>();

const text = ref(formatTime(modelValue));
watch(
  () => modelValue,
  value => (text.value = formatTime(value))
);

function type(value: string | number | null) {
  text.value = String(value ?? "");
  const minute = parseTime(text.value);
  if (immediate && minute !== null && minute !== modelValue)
    emit("update:modelValue", minute);
}

function commit() {
  const next = Math.max(min, parseTime(text.value) ?? modelValue);
  text.value = formatTime(next);
  if (next !== modelValue) emit("update:modelValue", next);
}
</script>
