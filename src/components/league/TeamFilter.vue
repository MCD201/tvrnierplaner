<template>
  <q-select
    v-model="team"
    outlined
    dense
    clearable
    emit-value
    map-options
    bg-color="white"
    :options="options"
    :label="t('league.schedule.team')"
  />
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueStore } from "@/stores/league";

const team = defineModel<string | null>({ required: true });
const { t } = useI18n();
const store = useLeagueStore();
const options = computed(() =>
  (store.current?.teams ?? [])
    .map(({ id, name }) => ({ value: id, label: name }))
    .toSorted((a, b) => a.label.localeCompare(b.label, "de", { numeric: true }))
);
</script>
