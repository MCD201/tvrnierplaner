<template>
  <q-select
    v-model="sport"
    outlined
    emit-value
    map-options
    :options="options"
    :label="t('sports.label')"
  />
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

import { SPORTS, type Sport } from "@/domain/types";

const sport = defineModel<Sport>({ required: true });
const { t } = useI18n();
const options = SPORTS.map(value => ({
  value,
  label: t(`sports.names.${value}`)
}));
</script>
