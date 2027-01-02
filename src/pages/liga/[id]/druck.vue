<template>
  <NeedsLeaguePlan v-if="!league?.fixtures || !store.table" />
  <div v-else class="stack">
    <q-card flat bordered class="print-hide">
      <q-card-section class="stack">
        <q-option-group v-model="kind" inline :options="kinds" />
        <div class="row items-center q-gutter-md">
          <q-btn-toggle
            v-model="paper"
            no-caps
            unelevated
            toggle-color="primary"
            color="white"
            text-color="primary"
            :aria-label="t('prints.paper')"
            :options="papers"
          />
          <TeamFilter v-if="kind === 'teams'" v-model="teamId" class="filter" />
          <q-toggle
            v-if="kind === 'table'"
            v-model="withSides"
            :label="t('league.prints.withSides')"
          />
          <q-toggle
            v-if="kind === 'table' && league && hasChances(league)"
            v-model="withChances"
            :label="t('league.prints.withChances')"
          />
          <q-space />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="print"
            :loading="isComputing"
            :label="t('prints.print')"
            @click="sheets?.print()"
          />
        </div>
        <q-option-group
          v-if="kind === 'stats'"
          v-model="sections"
          type="checkbox"
          inline
          :options="sectionOptions"
        />
        <div class="text-caption text-grey-8">
          {{ t("league.prints.pdfHint") }}
        </div>
        <q-banner v-if="hasProblems" rounded dense class="bg-amber-2">
          {{ t("prints.problems") }}
        </q-banner>
      </q-card-section>
    </q-card>

    <CalendarCard class="print-hide" />

    <PrintPaper
      ref="sheets"
      :paper="paper"
      :footer="stamp"
      @before-print="takeStamp"
    >
      <PrintSheet v-if="kind === 'plan'" :title="documentName" :stamp="stamp">
        <section v-for="round in rounds" :key="round.number" class="block">
          <h3>{{ t("league.schedule.round", { n: round.number }) }}</h3>
          <PrintFixtures :fixtures="round.fixtures" />
          <p v-if="round.idle">
            {{ t("league.schedule.idle", { teams: round.idle }) }}
          </p>
        </section>
      </PrintSheet>
      <template v-else-if="kind === 'teams'">
        <PrintSheet
          v-for="team in teams"
          :key="team.id"
          :title="team.name"
          :stamp="stamp"
        >
          <PrintFixtures :fixtures="fixturesOf(team.id)" :team-id="team.id" />
        </PrintSheet>
      </template>
      <template v-else-if="kind === 'venues'">
        <PrintSheet
          v-for="{ venue, fixtures } in venues"
          :key="venue.id"
          :title="venue.name"
          :stamp="stamp"
        >
          <p v-if="venue.address">{{ venue.address }}</p>
          <PrintFixtures :fixtures="fixtures" hide-venue />
        </PrintSheet>
      </template>
      <PrintSheet
        v-else-if="kind === 'playoffs'"
        :title="documentName"
        :stamp="stamp"
      >
        <section v-for="(duels, r) in playoffs" :key="r">
          <h3>{{ playoffRoundName(playoffs.length - 1 - r) }}</h3>
          <div v-for="duel in duels" :key="duel.id" class="block">
            <p class="duel">
              <span
                v-for="(id, side) in duel.teams"
                :key="side"
                :class="{
                  winner: id && duel.winner === id,
                  second: side === 1
                }"
                >{{
                  id
                    ? `${seedOf(id)}. ${teamName(id)}`
                    : feederName(duel, side as 0 | 1)
                }}</span
              >
              <template v-if="duelScore(duel)">
                · {{ duelScore(duel) }} {{ duelScoreUnit(duel) }}
              </template>
              <template v-if="league.playoffs?.deciders[duel.id]">
                ·
                {{
                  t("league.playoffs.decided", {
                    score: league.playoffs.deciders[duel.id]!.join(":"),
                    team: teamName(duel.winner!)
                  })
                }}
              </template>
            </p>
            <PrintFixtures :fixtures="duel.games" />
          </div>
        </section>
      </PrintSheet>
      <PrintSheet
        v-else-if="kind === 'stats'"
        :title="documentName"
        :stamp="printed"
      >
        <p>{{ t("league.stats.scope") }}</p>
        <section
          v-for="section in printedSections"
          :key="section"
          class="block"
        >
          <h3>{{ t(`league.stats.${section}.heading`) }}</h3>
          <LeagueStat :section="section" :league="league" print />
        </section>
      </PrintSheet>
      <PrintSheet v-else :title="documentName" :stamp="printed">
        <div class="tables">
          <GroupTable
            :group="store.table"
            :title="documentName"
            :qualifiers="0"
            :note="penaltyNote()"
            :chance-text="chances ? chanceText : undefined"
          />
        </div>
        <div v-for="side in printedSides" :key="side" class="tables block">
          <GroupTable
            :group="leagueTable(league, { side })"
            :title="t(`league.table.title.${side}`)"
            :qualifiers="0"
            :note="penaltyNote(true)"
          />
        </div>
        <section v-if="latest.length > 0" class="block">
          <h3>{{ t("league.prints.latest") }}</h3>
          <PrintFixtures :fixtures="latest" />
        </section>
        <section v-if="next.length > 0" class="block">
          <h3>{{ t("league.prints.next") }}</h3>
          <PrintFixtures :fixtures="next" />
        </section>
      </PrintSheet>
    </PrintPaper>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import GroupTable from "@/components/GroupTable.vue";
import CalendarCard from "@/components/league/CalendarCard.vue";
import NeedsLeaguePlan from "@/components/league/NeedsLeaguePlan.vue";
import PrintFixtures from "@/components/league/PrintFixtures.vue";
import LeagueStat from "@/components/league/stats/LeagueStat.vue";
import TeamFilter from "@/components/league/TeamFilter.vue";
import PrintPaper from "@/components/print/PrintPaper.vue";
import PrintSheet from "@/components/print/PrintSheet.vue";
import { useChances } from "@/composables/useChances";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { hasChances } from "@/domain/league/chances";
import { leagueProblems, venueOf } from "@/domain/league/check";
import type { Fixture } from "@/domain/league/types";
import { allFixtures, playoffRounds } from "@/domain/league/playoffs";
import {
  hasStats,
  STAT_SECTIONS,
  type StatSection
} from "@/domain/league/stats";
import { statusOf } from "@/domain/league/status";
import {
  byDate,
  idleTeams,
  leagueTable,
  nextLeagueNotice
} from "@/domain/league/view";
import { useLeagueStore } from "@/stores/league";

const { t, d } = useI18n();
const store = useLeagueStore();
const {
  teamList,
  teamName,
  penaltyNote,
  playoffRoundName,
  feederName,
  seedOf,
  duelScore,
  duelScoreUnit
} = useLeagueLabels();
const league = computed(() => store.current);

const KINDS = [
  "plan",
  "teams",
  "venues",
  "table",
  "playoffs",
  "stats"
] as const;
const kind = ref<(typeof KINDS)[number]>("plan");
const playoffs = computed(() =>
  league.value ? playoffRounds(league.value) : []
);
const kinds = computed(() =>
  KINDS.filter(value => {
    if (value === "playoffs") return playoffs.value.length > 0;
    return value !== "stats" || (!!league.value && hasStats(league.value));
  }).map(value => ({ value, label: t(`league.prints.${value}`) }))
);
const sections = ref<StatSection[]>([...STAT_SECTIONS]);
const sectionOptions = STAT_SECTIONS.map(value => ({
  value,
  label: t(`league.stats.${value}.heading`)
}));
const printedSections = computed(() =>
  STAT_SECTIONS.filter(section => sections.value.includes(section))
);
/** Zeigt Ergebnisse statt Termine und braucht deshalb keine Nummer */
const isStand = computed(
  () => kind.value === "table" || kind.value === "stats"
);
const documentName = computed(() => t(`league.prints.${kind.value}`));
const paper = ref<"A4" | "A3">("A4");
const papers = (["A4", "A3"] as const).map(value => ({ value, label: value }));
const teamId = ref<string | null>(null);
const withSides = ref(false);
const withChances = ref(false);
const { chances, isComputing, chanceText } = useChances(
  computed(() => kind.value === "table" && withChances.value)
);
const printedSides = computed(() =>
  withSides.value ? (["home", "away"] as const) : []
);
const sheets = ref<InstanceType<typeof PrintPaper>>();
const now = ref(new Date().toISOString());

const all = computed(() =>
  league.value ? byDate(league.value, allFixtures(league.value)) : []
);
const rounds = computed(() =>
  [...new Set((league.value?.fixtures ?? []).map(f => f.round))]
    .toSorted((a, b) => a - b)
    .map(number => ({
      number,
      fixtures: all.value.filter(f => f.round === number),
      idle: teamList(idleTeams(league.value!, number))
    }))
);
const teams = computed(() =>
  (league.value?.teams ?? [])
    .filter(team => !teamId.value || team.id === teamId.value)
    .toSorted((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }))
);
const fixturesOf = (id: string) =>
  all.value.filter(f => f.home === id || f.away === id);
const venues = computed(() =>
  (league.value?.venues ?? [])
    .map(venue => ({
      venue,
      fixtures: all.value.filter(
        f => venueOf(league.value!, f)?.id === venue.id
      )
    }))
    .filter(({ fixtures }) => fixtures.length > 0)
);

/** So viele Spiele, wie ein Spieltag hat */
const perRound = computed(() =>
  Math.floor((league.value?.teams.length ?? 0) / 2)
);
const kindOf = (f: Fixture) => statusOf(league.value!, f).kind;
const latest = computed(() =>
  perRound.value
    ? all.value.filter(f => kindOf(f) === "played").slice(-perRound.value)
    : []
);
const next = computed(() =>
  all.value.filter(f => kindOf(f) === "open").slice(0, perRound.value)
);

const hasProblems = computed(
  () =>
    !!league.value && !isStand.value && leagueProblems(league.value).length > 0
);

const date = (iso: string) =>
  d(new Date(iso), { dateStyle: "short", timeStyle: "short" });
const printed = computed(() => t("prints.printed", { date: date(now.value) }));
const stamp = computed(() => {
  if (isStand.value || !league.value) return printed.value;
  const { revision, printedAt } = nextLeagueNotice(league.value, now.value);
  return t("prints.revision", { n: revision, date: date(printedAt) });
});

/** Erst beim Drucken wird die angezeigte Nummer vergeben */
function takeStamp() {
  now.value = new Date().toISOString();
  if (league.value && !isStand.value)
    store.setNotice(nextLeagueNotice(league.value, now.value));
}
</script>

<style scoped>
.filter {
  width: 240px;
}
.block {
  break-inside: avoid;
  margin-bottom: 1.2em;
}
h3 {
  margin: 0 0 0.3em;
  font-size: 1.2em;
  font-weight: 700;
  line-height: 1.3;
}
.duel {
  margin: 0 0 0.2em;
}
.second::before {
  content: " – ";
  font-weight: 400;
}
.winner {
  font-weight: 700;
}
.tables {
  margin-bottom: 1.5em;
}
</style>
