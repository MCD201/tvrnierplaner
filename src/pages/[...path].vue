<template>
  <div class="fullscreen column flex-center q-gutter-md">
    <div class="text-h5">{{ t("app.notFound") }}</div>
    <q-btn color="primary" unelevated no-caps to="/" :label="t('app.back')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

const { t } = useI18n();
</script>
