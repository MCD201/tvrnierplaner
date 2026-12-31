<template>
  <div>
    <p class="text-body2 text-grey-8">{{ t("format.rulesHint") }}</p>
    <div class="text-subtitle2 q-mb-xs">
      {{ perSet ? t("format.pointsPerSet") : t("format.pointsPerMatch") }}
    </div>
    <div class="row q-col-gutter-sm">
      <NumberInput
        v-for="field in fields"
        :key="field"
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue[field]"
        :min="0"
        :max="10"
        :step="0.5"
        :label="t(`format.${field}`)"
        @update:model-value="value => update({ [field]: value })"
      />
    </div>

    <div class="text-subtitle2 q-mt-md">{{ t("format.order") }}</div>
    <q-list dense>
      <q-item v-for="(criterion, i) in modelValue.order" :key="criterion">
        <q-item-section side class="numbers">{{ i + 1 }}.</q-item-section>
        <q-item-section>{{ name(criterion) }}</q-item-section>
        <q-item-section side>
          <div class="row no-wrap">
            <q-btn
              flat
              round
              dense
              icon="arrow_upward"
              :disable="i === 0"
              :aria-label="t('format.moveUp', { name: name(criterion) })"
              @click="move(i, i - 1)"
            />
            <q-btn
              flat
              round
              dense
              icon="arrow_downward"
              :disable="i === modelValue.order.length - 1"
              :aria-label="t('format.moveDown', { name: name(criterion) })"
              @click="move(i, i + 1)"
            />
            <q-btn
              flat
              round
              dense
              icon="close"
              :disable="modelValue.order.length === 1"
              :aria-label="
                t('format.removeCriterion', { name: name(criterion) })
              "
              @click="
                update({
                  order: modelValue.order.filter(c => c !== criterion)
                })
              "
            />
          </div>
        </q-item-section>
      </q-item>
    </q-list>
    <div class="row items-center q-gutter-sm">
      <span class="text-body2 text-grey-8">{{ t("format.orderEnd") }}</span>
      <q-btn-dropdown
        v-if="unused.length > 0"
        v-model="menu"
        flat
        dense
        no-caps
        color="primary"
        :label="t('format.addCriterion')"
      >
        <q-list>
          <q-item
            v-for="criterion in unused"
            :key="criterion"
            clickable
            @click="add(criterion)"
          >
            <q-item-section>{{ name(criterion) }}</q-item-section>
          </q-item>
        </q-list>
      </q-btn-dropdown>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import NumberInput from "@/components/NumberInput.vue";
import { CRITERIA, type Criterion, type TableRules } from "@/domain/types";

const { modelValue, perSet } = defineProps<{
  modelValue: TableRules;
  /** Punkte je Satz statt je Spiel */
  perSet: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [rules: TableRules] }>();
const { t } = useI18n();
const menu = ref(false);

const fields = computed(() =>
  perSet
    ? (["setWin", "setDraw"] as const)
    : (["winClear", "winNarrow", "lossNarrow", "lossClear"] as const)
);
const unused = computed(() =>
  CRITERIA.filter(c => !modelValue.order.includes(c))
);
const name = (criterion: Criterion) => t(`format.criteria.${criterion}`);

const update = (change: Partial<TableRules>) =>
  emit("update:modelValue", { ...modelValue, ...change });

function add(criterion: Criterion) {
  menu.value = false;
  update({ order: [...modelValue.order, criterion] });
}

function move(from: number, to: number) {
  const order = [...modelValue.order];
  order.splice(to, 0, ...order.splice(from, 1));
  update({ order });
}
</script>
