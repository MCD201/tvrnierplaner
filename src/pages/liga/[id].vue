<template>
  <q-layout view="hHh lpR fFf">
    <q-header class="print-hide">
      <q-toolbar class="page">
        <q-btn
          flat
          round
          icon="arrow_back"
          to="/"
          :aria-label="t('app.back')"
        />
        <q-toolbar-title>{{ store.current?.name }}</q-toolbar-title>
        <template v-if="store.current">
          <q-btn
            flat
            no-caps
            icon="undo"
            :label="$q.screen.gt.sm ? t('app.undo') : ''"
            :aria-label="t('app.undo')"
            :disable="!store.canUndo"
            @click="store.undo"
          />
          <BackupMenu />
        </template>
      </q-toolbar>
      <q-tabs
        v-if="store.current"
        class="page"
        align="left"
        no-caps
        outside-arrows
        mobile-arrows
      >
        <q-route-tab
          v-for="tab in tabs"
          :key="tab.name"
          :to="tab.to"
          exact
          :label="t(`league.tabs.${tab.name}`)"
        />
      </q-tabs>
    </q-header>

    <q-page-container>
      <q-page class="page q-pa-md">
        <template v-if="store.current">
          <BackupBanner class="q-mb-md print-hide" />
          <router-view />
        </template>
        <div v-else-if="loaded" class="column items-center q-pa-xl">
          <div class="q-mb-md">{{ t("league.notFound") }}</div>
          <q-btn
            color="primary"
            unelevated
            no-caps
            to="/"
            :label="t('app.back')"
          />
        </div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";

import BackupBanner from "@/components/BackupBanner.vue";
import BackupMenu from "@/components/BackupMenu.vue";
import { provideLeague } from "@/composables/useCompetition";
import { useLeagueStore } from "@/stores/league";

provideLeague();
const { t } = useI18n();
const $q = useQuasar();
const route = useRoute("/liga/[id]");
const store = useLeagueStore();
/** Danach heißt ein leerer Store: Liga fehlt oder wurde gelöscht */
const loaded = ref(false);

watch(
  () => route.params.id,
  async id => {
    if (!id) return;
    loaded.value = false;
    await store.open(id);
    loaded.value = true;
  },
  { immediate: true }
);
onBeforeUnmount(store.close);
watch(
  () => store.refused,
  () => $q.notify({ type: "warning", message: t("league.playoffs.refused") })
);

const tabs = computed(() => {
  const base = `/liga/${route.params.id}`;
  return [
    { name: "teams", to: base },
    { name: "rules", to: `${base}/regeln` },
    { name: "schedule", to: `${base}/terminplan` },
    { name: "matches", to: `${base}/spiele` },
    { name: "table", to: `${base}/tabelle` },
    { name: "playoffs", to: `${base}/playoffs` },
    { name: "prints", to: `${base}/druck` }
  ];
});
</script>
