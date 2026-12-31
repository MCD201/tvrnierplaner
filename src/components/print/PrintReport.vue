<template>
  <article class="report">
    <header>
      <div>
        <div>{{ store.current?.name }}</div>
        <h3>
          {{ t("match.number", { n: item.match.number }) }},
          {{ matchTitle(item.match) }}
        </h3>
        <div>{{ modeText(item.match) }}</div>
      </div>
      <div v-if="entry" class="when numbers">
        <strong>{{ entryTime(entry) }}</strong>
        <strong>{{ t("plan.court", { n: entry.court }) }}</strong>
        <small>{{ stamp }}</small>
      </div>
    </header>
    <table>
      <thead>
        <tr>
          <th class="set" />
          <th>
            {{ known(0) ?? "" }}<small v-if="!known(0)">{{ origin(0) }}</small>
          </th>
          <th class="score">{{ t("prints.result") }}</th>
          <th>
            {{ known(1) ?? "" }}<small v-if="!known(1)">{{ origin(1) }}</small>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="set in sets" :key="set">
          <th class="set">{{ set }}</th>
          <td />
          <td class="score">:</td>
          <td />
        </tr>
      </tbody>
    </table>
    <footer>
      <div>
        {{ t("plan.refereeLabel") }}:
        {{ entry?.referee ? placeName(entry.referee) : "" }}
      </div>
      <div class="signatures">
        <span>{{ t("plan.refereeLabel") }}</span>
        <span>{{ known(0) ?? origin(0) }}</span>
        <span>{{ known(1) ?? origin(1) }}</span>
      </div>
      <small>{{ t("prints.reportHint") }}</small>
    </footer>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import { useModeText } from "@/composables/useModeText";
import { maxSets } from "@/domain/result";
import { matchMode, mustDecide, type MatchView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

/** Leerer Spielbericht, zwei passen auf eine Seite */
const { item } = defineProps<{ item: MatchView; stamp: string }>();
const { t } = useI18n();
const store = useTournamentStore();
const { teamName, slotName, placeName, matchTitle, entryTime } = useLabels();
const { modeText } = useModeText();

const entry = computed(() => store.current?.plan?.entries[item.match.id]);

function known(side: 0 | 1): string | null {
  const teamId = item.teamIds[side];
  return teamId ? teamName(teamId) : null;
}
/** Wer hier spielen wird, solange das Team noch nicht feststeht */
const origin = (side: 0 | 1) => slotName(item.match.slots[side]);

const sets = computed(() => {
  const mode = matchMode(store.current!, item.match);
  const hasDecider = mustDecide(item.match, mode);
  if (mode.kind === "goals")
    return [
      ...(mode.sets > 1
        ? Array.from({ length: mode.sets }, (_, i) =>
            t("prints.period", { n: i + 1 })
          )
        : []),
      t("prints.finalScore"),
      ...(hasDecider ? [t("prints.decider")] : [])
    ];
  const count = maxSets(mode, hasDecider);
  return Array.from({ length: count }, (_, i) =>
    mode.kind !== "bestOf" && i === mode.sets
      ? t("prints.decider")
      : t("prints.set", { n: i + 1 })
  );
});
</script>

<style scoped>
.report {
  display: flex;
  flex-direction: column;
  height: 37em;
  break-inside: avoid;
}
.report + .report {
  margin-top: 2em;
  padding-top: 2em;
  border-top: 1px dashed rgb(0 0 0 / 50%);
}
/* Die Schnittkante braucht es nur zwischen zwei Berichten einer Seite */
.report:nth-of-type(2n + 1) {
  break-before: page;
  margin-top: 0;
  border-top: 0;
}
.report:first-of-type {
  break-before: auto;
  padding-top: 0;
}
header {
  display: flex;
  justify-content: space-between;
  gap: 1em;
}
h3 {
  margin: 0;
  font-size: 1.5em;
  font-weight: 700;
  line-height: 1.3;
}
.when {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 1.3em;
}
table {
  flex: 1;
  width: 100%;
  margin: 0.8em 0;
  border-collapse: collapse;
  table-layout: fixed;
}
th,
td {
  padding: 0.3em;
  border: 1px solid black;
}
thead th {
  height: 2.6em;
  font-size: 1.15em;
}
thead small {
  font-weight: 400;
  vertical-align: bottom;
}
.set {
  width: 6.5em;
}
.score {
  width: 8em;
  text-align: center;
}
.signatures {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2em;
  margin: 2.6em 0 0.6em;
}
.signatures span {
  padding-top: 0.2em;
  border-top: 1px solid black;
  font-size: 0.85em;
}
</style>
