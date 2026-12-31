<template>
  <table class="list">
    <thead>
      <tr>
        <th>{{ t("plan.time") }}</th>
        <th>{{ t("prints.match") }}</th>
        <th>{{ t("prints.pairing") }}</th>
        <th>{{ t("plan.refereeLabel") }}</th>
        <th class="result">{{ t("prints.result") }}</th>
      </tr>
    </thead>
    <tbody v-for="day in days" :key="day.day">
      <tr v-if="days.length > 1">
        <th colspan="5" class="day">{{ dayName(day.day) }}</th>
      </tr>
      <tr v-for="{ match, entry } in day.items" :key="match.id">
        <td class="time numbers">{{ formatTime(entry.start) }}</td>
        <td class="number">
          {{ match.number }}<br />
          <small>{{ matchTitle(match) }}</small>
        </td>
        <td class="pairing">
          {{ placeName(match.slots[0]) }}<br />
          {{ placeName(match.slots[1]) }}
        </td>
        <td>
          {{
            entry.referee && !noteOf(match.id) ? placeName(entry.referee) : ""
          }}
        </td>
        <td class="result numbers">{{
          noteOf(match.id) || scoreOf(match.id)
        }}</td>
      </tr>
    </tbody>
  </table>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import { planDays, plannedMatches } from "@/domain/plan";
import { formatTime } from "@/domain/time";
import { useTournamentStore } from "@/stores/tournament";

const { court } = defineProps<{ court: number }>();
const { t } = useI18n();
const store = useTournamentStore();
const { placeName, matchTitle, setScore, dayName, statusText } = useLabels();

const days = computed(() => {
  const tournament = store.current;
  if (!tournament) return [];
  const items = plannedMatches(tournament).filter(p => p.entry.court === court);
  return planDays(tournament)
    .map(day => ({ day, items: items.filter(p => p.entry.day === day) }))
    .filter(day => day.items.length > 0);
});

function noteOf(matchId: string): string {
  const item = store.view?.matches.find(m => m.match.id === matchId);
  return item ? statusText(item) : "";
}

function scoreOf(matchId: string): string {
  const result = store.current?.results[matchId];
  return result ? setScore(result) : "";
}
</script>

<style scoped>
.time {
  width: 4em;
  font-size: 1.2em;
  font-weight: 700;
}
.number {
  width: 9em;
}
.pairing {
  font-weight: 500;
}
.result {
  width: 7em;
  text-align: center;
}
.day {
  padding-top: 0.8em;
  text-align: left;
}
</style>
