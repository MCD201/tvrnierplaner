<template>
  <section>
    <h2 class="text-h6 q-mt-sm q-mb-xs">{{ t("league.stats.heading") }}</h2>
    <p class="text-caption text-grey-8 q-mb-sm">
      {{ t("league.stats.scope") }}
    </p>
    <q-list bordered separator class="bg-white rounded-borders">
      <q-expansion-item
        v-for="section in STAT_SECTIONS"
        :key="section"
        :label="t(`league.stats.${section}.heading`)"
        :caption="t(`league.stats.${section}.caption`)"
        header-class="text-weight-medium"
        @before-show="opened.add(section)"
      >
        <div class="q-pa-md">
          <LeagueStat
            v-if="opened.has(section)"
            :section="section"
            :league="league"
          />
        </div>
      </q-expansion-item>
    </q-list>
  </section>
</template>

<script setup lang="ts">
import { reactive } from "vue";
import { useI18n } from "vue-i18n";

import { STAT_SECTIONS, type StatSection } from "@/domain/league/stats";
import type { League } from "@/domain/league/types";

import LeagueStat from "./LeagueStat.vue";

/** Aufklappbare Statistiken, gerechnet wird erst beim Aufklappen */
defineProps<{ league: League }>();
const { t } = useI18n();
const opened = reactive(new Set<StatSection>());
</script>
