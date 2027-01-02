<template>
  <table class="list numbers">
    <tbody>
      <tr v-for="fixture in fixtures" :key="fixture.id">
        <td class="date">
          {{
            appointmentOf(fixture)
              ? longDate(appointmentOf(fixture)!.date)
              : t("league.schedule.noDate")
          }}
        </td>
        <td class="time">{{ timeName(fixture) }}</td>
        <td v-if="teamId" class="side">
          {{
            fixture.home === teamId
              ? t("league.prints.home")
              : t("league.prints.away")
          }}
        </td>
        <td>
          <template v-if="teamId">
            {{
              t("prints.against", {
                team: teamName(
                  fixture.home === teamId ? fixture.away : fixture.home
                )
              })
            }}
          </template>
          <template v-else>
            {{ teamName(fixture.home) }} {{ t("match.versus") }}
            {{ teamName(fixture.away) }}
          </template>
          <div v-if="fixture.playoff" class="small">
            {{
              [roundName(fixture), gameName(fixture)].filter(Boolean).join(", ")
            }}
          </div>
          <div v-if="movedNote(fixture)" class="small">
            {{ movedNote(fixture) }}
          </div>
        </td>
        <td v-if="!hideVenue" class="venue">{{ venueName(fixture) }}</td>
        <td class="score">
          {{ scoreOf(fixture) }}
          <div v-if="noteOf(fixture)" class="small">{{ noteOf(fixture) }}</div>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { Fixture } from "@/domain/league/types";

/** Spielliste für den Druck, mit `teamId` aus Sicht dieses Teams */
defineProps<{ fixtures: Fixture[]; teamId?: string; hideVenue?: boolean }>();
const { t } = useI18n();
const {
  teamName,
  longDate,
  timeName,
  venueName,
  roundName,
  gameName,
  scoreOf,
  noteOf,
  movedNote,
  appointmentOf
} = useLeagueLabels();
</script>

<style scoped>
.small {
  font-size: 0.85em;
  font-weight: 400;
}
.date {
  width: 8.5em;
  white-space: nowrap;
}
.time {
  width: 4em;
}
.side {
  width: 6em;
}
.venue {
  width: 30%;
}
.score {
  width: 5em;
  font-weight: 700;
  text-align: right;
}
</style>
