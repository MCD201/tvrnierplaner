<template>
  <q-card flat bordered>
    <q-card-section class="stack">
      <h2 class="text-h6 q-my-none">{{ t("league.calendar.heading") }}</h2>
      <div class="text-body2 text-grey-8">{{ t("league.calendar.hint") }}</div>
      <div class="row items-center q-gutter-md">
        <q-select
          v-model="teamId"
          class="select"
          outlined
          dense
          emit-value
          map-options
          :options="options"
          :label="t('league.calendar.for')"
        />
        <q-btn
          outline
          no-caps
          color="primary"
          icon="calendar_month"
          :label="t('league.calendar.save')"
          @click="save"
        />
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { leagueCalendar } from "@/domain/league/calendar";
import { downloadFile, safeFileName } from "@/services/backup-file";
import { useLeagueStore } from "@/stores/league";

const { t } = useI18n();
const store = useLeagueStore();
const { teamName } = useLeagueLabels();

const teamId = ref<string | null>(null);
const options = computed(() => [
  { value: null, label: t("league.calendar.all") },
  ...(store.current?.teams ?? [])
    .map(({ id, name }) => ({ value: id, label: name }))
    .toSorted((a, b) => a.label.localeCompare(b.label, "de", { numeric: true }))
]);

function save() {
  const league = store.current!;
  const name = [league.name, ...(teamId.value ? [teamName(teamId.value)] : [])];
  downloadFile(
    safeFileName(name.join(" "), "ics"),
    leagueCalendar(league, teamId.value, new Date()),
    "text/calendar;charset=utf-8"
  );
}
</script>

<style scoped>
.select {
  width: 280px;
}
</style>
