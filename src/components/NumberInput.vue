<template>
  <q-input
    outlined
    :dense="dense"
    :disable="disable"
    :label="label"
    :hint="hint"
    :hide-bottom-space="!hint"
    :model-value="text"
    :inputmode="step % 1 === 0 ? 'numeric' : 'decimal'"
    input-class="numbers"
    @update:model-value="value => (text = String(value ?? ''))"
    @blur="commit"
    @keydown.enter.prevent="commit"
  />
</template>

<script setup lang="ts" generic="Clearable extends boolean = false">
import { ref, watch } from "vue";

/**
 * Zahlenfeld, das erst beim Verlassen oder mit Enter übernimmt. Werte
 * außerhalb der Grenzen werden angepasst, Unlesbares wird verworfen.
 */
type Value = Clearable extends true ? number | null : number;

const {
  modelValue,
  min,
  max,
  step = 1,
  clearable
} = defineProps<{
  modelValue: Value;
  min: number;
  max: number;
  /** 1 für ganze Zahlen, 0.5 für halbe */
  step?: number;
  clearable?: Clearable;
  label: string;
  hint?: string;
  dense?: boolean;
  disable?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [value: Value] }>();

const show = (value: number | null) =>
  value === null ? "" : String(value).replace(".", ",");

const text = ref(show(modelValue));
watch(
  () => modelValue,
  value => (text.value = show(value))
);

function commit() {
  const raw = text.value.trim().replace(",", ".");
  let next: number | null = modelValue;
  if (raw === "") next = clearable ? null : modelValue;
  else if (Number.isFinite(Number(raw)))
    next = Math.min(max, Math.max(min, Math.round(Number(raw) / step) * step));
  text.value = show(next);
  if (next !== modelValue) emit("update:modelValue", next as Value);
}
</script>
