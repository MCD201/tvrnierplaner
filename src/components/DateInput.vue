<template>
  <q-input
    outlined
    dense
    type="date"
    stack-label
    hide-bottom-space
    :label="label"
    :min="min"
    :model-value="text"
    input-class="numbers"
    @update:model-value="value => (text = String(value ?? ''))"
    @blur="commit"
    @keydown.enter.prevent="commit"
  />
</template>

<script setup lang="ts">
import { ref, watch } from "vue";

/** Datum als JJJJ-MM-TT, übernimmt wie NumberInput erst am Ende */
const { modelValue, immediate } = defineProps<{
  modelValue: string | null;
  label: string;
  min?: string;
  /** Schon beim Tippen übernehmen, für Dialoge mit eigenem Speichern */
  immediate?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [date: string | null] }>();

const text = ref(modelValue ?? "");
watch(
  () => modelValue,
  value => (text.value = value ?? "")
);
watch(text, () => immediate && commit());

function commit() {
  // Beim Tippen der Jahreszahl meldet der Browser kurz Jahre wie 0002
  const next = text.value >= "2000" ? text.value : null;
  if (next !== modelValue) emit("update:modelValue", next);
}
</script>
