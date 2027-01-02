<template>
  <div class="scroll">
    <table
      class="cross numbers"
      :class="{ paper: print, stacked: fit.isStacked }"
      :style="print ? { '--cell': `${fit.size}em` } : undefined"
    >
      <thead>
        <tr>
          <th class="name">{{ t("league.stats.cross.corner") }}</th>
          <th v-for="(id, i) in cross.teamIds" :key="id">
            <abbr :title="teamName(id)">{{ i + 1 }}</abbr>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(home, i) in cross.teamIds" :key="home">
          <th class="name" scope="row" :title="teamName(home)"
            >{{ i + 1 }}. {{ teamName(home) }}</th
          >
          <td
            v-for="away in cross.teamIds"
            :key="away"
            :class="{ self: home === away, ...look(home, away) }"
            :title="titleOf(home, away)"
          >
            <template v-if="fit.isStacked">
              <div v-for="(part, k) in textOf(home, away).split(':')" :key="k">
                {{ part }}
              </div>
            </template>
            <template v-else>{{ textOf(home, away) }}</template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { crossStats } from "@/domain/league/stats";
import { statusOf } from "@/domain/league/status";
import type { League } from "@/domain/league/types";
import { winnerSide } from "@/domain/result";

/** Alle Ergebnisse, Heimteams in den Zeilen und Gastteams in den Spalten */
const { league, print } = defineProps<{
  league: League;
  /** Auf Papier muss die ganze Breite auf die Seite passen */
  print?: boolean;
}>();
const { t } = useI18n();
const { teamName, scoreOf } = useLeagueLabels();
const cross = computed(() => crossStats(league));

const statusAt = (home: string, away: string) => {
  const fixture = cross.value.fixtureOf(home, away);
  return fixture ? statusOf(league, fixture) : null;
};
function textOf(home: string, away: string): string {
  const fixture = cross.value.fixtureOf(home, away);
  if (!fixture) return "";
  const isForfeit = statusOf(league, fixture).kind === "forfeit";
  return scoreOf(fixture) + (isForfeit ? "*" : "");
}
function titleOf(home: string, away: string): string | undefined {
  const score = textOf(home, away);
  return score
    ? `${teamName(home)} ${t("match.versus")} ${teamName(away)} ${score}`
    : undefined;
}
/**
 * Schriftgröße auf Papier. Die Seite ist etwa 53 em breit, davon 11 für die
 * Namen. Wird es zu klein, stehen die Zahlen eines Ergebnisses untereinander.
 */
const fit = computed(() => {
  const { teamIds } = cross.value;
  if (!print) return { size: 1, isStacked: false };
  const texts = teamIds.flatMap(a => teamIds.map(b => textOf(a, b)));
  const sizeFor = (length: number) =>
    Math.min(1, 42 / teamIds.length / (length * 0.6 + 0.6));
  const longest = (parts: string[]) => Math.max(2, ...parts.map(x => x.length));
  const inLine = sizeFor(longest(texts));
  if (inLine >= 0.7) return { size: inLine, isStacked: false };
  return {
    size: sizeFor(longest(texts.flatMap(x => x.split(/[: ]/)))),
    isStacked: true
  };
});
/** Heimsiege fett, damit das Muster auf einen Blick auffällt */
function look(home: string, away: string) {
  const result = statusAt(home, away)?.result;
  return { won: !!result && winnerSide(result.sets) === 0 };
}
</script>

<style scoped>
.scroll {
  overflow-x: auto;
}
.cross {
  border-collapse: collapse;
}
th,
td {
  min-width: 42px;
  padding: 5px 6px;
  text-align: center;
  white-space: nowrap;
  border: 1px solid rgb(0 0 0 / 12%);
}
th {
  font-weight: 500;
}
.name {
  position: sticky;
  left: 0;
  max-width: 200px;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  background: white;
}
.self {
  background: #cfd8dc;
  print-color-adjust: exact;
}
.won {
  font-weight: 700;
  background: #e3edf6;
  print-color-adjust: exact;
}
.paper {
  table-layout: fixed;
  max-width: 100%;
}
.paper th,
.paper td {
  width: 4em;
  min-width: 0;
  padding: 0.3em 0.2em;
  font-size: var(--cell);
}
.paper.stacked {
  width: 100%;
}
.paper.stacked th,
.paper.stacked td {
  width: auto;
  padding-block: 0.1em;
  line-height: 1.15;
  white-space: normal;
}
.paper.cross .name {
  position: static;
  width: 11em;
  font-size: 1em;
  white-space: nowrap;
}
abbr {
  text-decoration: none;
}
</style>
