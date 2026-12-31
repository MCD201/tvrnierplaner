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
          <q-btn
            v-if="store.current.draw"
            flat
            no-caps
            icon="cast"
            :label="$q.screen.gt.sm ? t('beamer.open') : ''"
            :aria-label="t('beamer.open')"
            @click="openBeamer"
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
          :label="t(`tabs.${tab.name}`)"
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
          <div class="q-mb-md">{{ t("tournament.notFound") }}</div>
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
import { useRoute, useRouter } from "vue-router";

import BackupBanner from "@/components/BackupBanner.vue";
import BackupMenu from "@/components/BackupMenu.vue";
import { hasGroupPhase, hasKnockoutPhase } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

const { t } = useI18n();
const $q = useQuasar();
const route = useRoute("/turnier/[id]");
const router = useRouter();
const store = useTournamentStore();
/** Danach heißt ein leerer Store: Turnier fehlt oder wurde gelöscht */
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

/** Eigenes Fenster, das auf den Beamer gezogen wird */
function openBeamer() {
  const { href } = router.resolve(`/beamer/${route.params.id}`);
  window.open(href, "beamer", "popup,width=1280,height=720");
}

const tabs = computed(() => {
  const base = `/turnier/${route.params.id}`;
  const format = store.current?.format;
  return [
    { name: "teams", to: base },
    { name: "format", to: `${base}/form` },
    { name: "schedule", to: `${base}/zeitplan` },
    { name: "matches", to: `${base}/spiele` },
    ...(format && hasGroupPhase(format)
      ? [{ name: "tables", to: `${base}/tabellen` }]
      : []),
    ...(format && hasKnockoutPhase(format)
      ? [{ name: "bracket", to: `${base}/turnierbaum` }]
      : []),
    { name: "ranking", to: `${base}/endstand` },
    { name: "prints", to: `${base}/aushang` }
  ];
});
</script>
