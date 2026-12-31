<template>
  <q-dialog :model-value="teamIds !== null" @update:model-value="emit('close')">
    <q-card style="width: 420px">
      <q-card-section>
        <div class="text-h6">{{ t("tables.lotTitle") }}</div>
        <div class="text-body2 text-grey-8">{{ t("tables.lotHint") }}</div>
      </q-card-section>
      <q-list>
        <q-item v-for="(teamId, i) in order" :key="teamId">
          <q-item-section side class="numbers">{{ i + 1 }}.</q-item-section>
          <q-item-section>{{ teamName(teamId) }}</q-item-section>
          <q-item-section side>
            <div class="row no-wrap">
              <q-btn
                flat
                round
                dense
                icon="arrow_upward"
                :disable="i === 0"
                :aria-label="t('format.moveUp', { name: teamName(teamId) })"
                @click="move(i, i - 1)"
              />
              <q-btn
                flat
                round
                dense
                icon="arrow_downward"
                :disable="i === order.length - 1"
                :aria-label="t('format.moveDown', { name: teamName(teamId) })"
                @click="move(i, i + 1)"
              />
            </div>
          </q-item-section>
        </q-item>
      </q-list>
      <q-card-actions>
        <q-btn
          flat
          no-caps
          color="primary"
          icon="casino"
          :label="t('tables.lotRandom')"
          @click="order = shuffle(order, Math.random)"
        />
        <q-space />
        <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
        <q-btn
          unelevated
          no-caps
          color="primary"
          :label="t('tables.lotSave')"
          @click="save"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import { useGuardedChange } from "@/composables/useGuardedChange";
import { useLabels } from "@/composables/useLabels";
import { shuffle } from "@/domain/draw";
import { lotKey } from "@/domain/table";

const { teamIds } = defineProps<{ teamIds: string[] | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const { teamName } = useLabels();
const guardedChange = useGuardedChange();

const order = ref<string[]>([]);
watch(
  () => teamIds,
  ids => {
    if (ids) order.value = [...ids];
  },
  { immediate: true }
);

function move(from: number, to: number) {
  const next = [...order.value];
  next.splice(to, 0, ...next.splice(from, 1));
  order.value = next;
}

async function save() {
  const lot = [...order.value];
  const saved = await guardedChange(draft => {
    draft.lots[lotKey(lot)] = lot;
  });
  if (saved) emit("close");
}
</script>
