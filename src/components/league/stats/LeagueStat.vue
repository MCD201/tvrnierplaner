<template>
  <div class="stat-body">
    <StatTable v-if="section === 'form'" :rows="form" :columns="formColumns">
      <template #cell-0="{ row }">
        <span
          v-for="{ fixture, outcome } in row.last"
          :key="fixture.id"
          class="outcome"
          :class="outcome"
          :title="gameText(fixture)"
          >{{ t(`league.stats.form.short.${outcome}`) }}</span
        >
      </template>
    </StatTable>

    <template v-else-if="section === 'sides'">
      <p v-if="spread.total > 0">
        {{
          t("league.stats.sides.league", {
            home: percent(spread.home / spread.total),
            away: percent(spread.away / spread.total)
          })
        }}
      </p>
      <StatTable
        :rows="sides"
        :columns="sideColumns"
        :groups="[
          { label: t('league.table.home'), span: 3 },
          { label: t('league.table.away'), span: 3 }
        ]"
      />
    </template>

    <StatTable
      v-else-if="section === 'attack'"
      :rows="attack"
      :columns="attackColumns"
    />

    <StatTable
      v-else-if="section === 'strength'"
      :rows="strength"
      :columns="strengthColumns"
    >
      <template #cell-0="{ row }">
        <span class="bar" aria-hidden="true"
          ><span :style="{ width: `${row.rating * 100}%` }"
        /></span>
        {{ percent(row.rating) }}
      </template>
    </StatTable>

    <template v-else-if="section === 'course'">
      <div v-if="print" class="minis">
        <div v-for="team in course.teams" :key="team.teamId" class="mini">
          <div class="mini-name">
            {{ team.ranks.at(-1) }}. {{ teamName(team.teamId) }}
          </div>
          <CourseChart :course="course" :selected="team.teamId" mini />
        </div>
      </div>
      <template v-else>
        <q-toggle
          v-model="asTable"
          dense
          class="q-mb-sm"
          :label="t('league.stats.course.asTable')"
        />
        <StatTable
          v-if="asTable"
          :rows="course.teams"
          :columns="courseColumns"
        />
        <CourseChart
          v-else
          :course="course"
          :selected="selected ?? course.teams[0]?.teamId ?? null"
          @select="teamId => (selected = teamId)"
        />
      </template>
    </template>

    <CrossTable
      v-else-if="section === 'cross'"
      :league="league"
      :print="print"
    />

    <dl v-else-if="section === 'records'" class="records">
      <template v-for="{ kind, fixtures, total } in records" :key="kind">
        <dt>{{
          kind === "most"
            ? t("league.stats.records.most", {
                unit: unitName,
                total: n(total)
              })
            : t(`league.stats.records.${kind}`)
        }}</dt>
        <dd>
          <div v-for="f in fixtures.slice(0, MAX_RECORDS)" :key="f.id">
            {{ gameText(f) }}
            <span v-if="setsOf(f)" class="detail">({{ setsOf(f) }})</span>
          </div>
          <div v-if="fixtures.length > MAX_RECORDS" class="detail">
            {{ t("league.stats.records.more", fixtures.length - MAX_RECORDS) }}
          </div>
        </dd>
      </template>
    </dl>

    <template v-else>
      <table v-for="(rows, i) in spreadRows" :key="i" class="spread numbers">
        <tbody>
          <tr v-for="{ label, count } in rows" :key="label">
            <th scope="row">{{ label }}</th>
            <td class="track">
              <span
                class="fill"
                :style="{ width: `${(count / spread.total) * 100}%` }"
              />
            </td>
            <td>{{ n(count) }}</td>
            <td>{{ percent(count / spread.total) }}</td>
          </tr>
        </tbody>
      </table>
    </template>

    <p v-if="note" class="note">{{ note }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { useSport } from "@/composables/useSport";
import {
  attackStats,
  courseStats,
  formStats,
  recordStats,
  sideStats,
  spreadStats,
  strengthStats,
  type AttackRow,
  type Course,
  type FormRow,
  type SideStat,
  type StatSection,
  type StrengthRow
} from "@/domain/league/stats";
import type { Fixture, League } from "@/domain/league/types";

import CourseChart from "./CourseChart.vue";
import CrossTable from "./CrossTable.vue";
import StatTable, { type StatColumn } from "./StatTable.vue";

/** Inhalt eines Bereichs. Gerechnet wird nur, was der Bereich braucht. */
const { section, league, print } = defineProps<{
  section: StatSection;
  league: League;
  /** Für Papier: ohne Bedienung */
  print?: boolean;
}>();
const { t, n } = useI18n();
const { teamName, longDate, appointmentOf, scoreOf, setsOf } =
  useLeagueLabels();
const { isGoals, unitName } = useSport();

/** So viele gleich gute Spiele stehen bei einem Rekord */
const MAX_RECORDS = 3;
const NONE = "–";
const asTable = ref(false);
const selected = ref<string | null>(null);

const percent = (value: number | null) =>
  value === null
    ? NONE
    : t("league.chances.percent", { value: n(Math.round(value * 100)) });
const decimal = (value: number | null, digits = 1) =>
  value === null
    ? NONE
    : n(value, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      });
/** "Fr., 12.05.2028 · Verein 5 gegen Verein 3 · 3:0" */
function gameText(f: Fixture): string {
  const at = appointmentOf(f);
  return [
    ...(at ? [longDate(at.date)] : []),
    `${teamName(f.home)} ${t("match.versus")} ${teamName(f.away)}`,
    scoreOf(f)
  ].join(" · ");
}

const form = computed(() => formStats(league));
const formColumns = computed((): StatColumn<FormRow>[] => [
  { label: t("league.stats.form.last"), text: () => "" },
  {
    label: t("league.stats.form.current"),
    text: ({ current }) =>
      current
        ? t(`league.stats.form.run.${current.outcome}`, current.length)
        : NONE
  },
  {
    label: t("league.stats.form.longest"),
    text: row => n(row.longestWin),
    sort: row => row.longestWin
  }
]);

const sides = computed(() => sideStats(league));
type SideRow = (typeof sides.value)[number];
const sideColumns = computed(() =>
  (["home", "away"] as const).flatMap((side): StatColumn<SideRow>[] => {
    const of = (row: SideRow): SideStat => row[side];
    return [
      { label: t("tables.played"), text: row => n(of(row).games) },
      {
        label: t("league.stats.sides.winRate"),
        text: row => percent(of(row).winRate),
        sort: row => of(row).winRate
      },
      {
        label: t("league.stats.sides.points"),
        text: row => decimal(of(row).points, 2),
        sort: row => of(row).points
      }
    ];
  })
);

const attack = computed(() => attackStats(league));
const diffOf = ({ scored, conceded }: AttackRow) =>
  scored === null || conceded === null ? null : scored - conceded;
const attackColumns = computed((): StatColumn<AttackRow>[] => [
  {
    label: t("league.stats.attack.scored"),
    text: row => decimal(row.scored),
    sort: row => row.scored
  },
  {
    label: t("tables.rank"),
    text: row => String(row.scoredRank ?? NONE)
  },
  {
    label: t("league.stats.attack.conceded"),
    text: row => decimal(row.conceded),
    sort: row => row.conceded,
    isLowFirst: true
  },
  {
    label: t("tables.rank"),
    text: row => String(row.concededRank ?? NONE)
  },
  {
    label: t("league.stats.attack.diff"),
    text: row => {
      const diff = diffOf(row);
      return (diff !== null && diff > 0 ? "+" : "") + decimal(diff);
    },
    sort: diffOf
  }
]);

const strength = computed(() => strengthStats(league));
const strengthColumns = computed((): StatColumn<StrengthRow>[] => [
  {
    label: t("league.stats.strength.rating"),
    text: row => percent(row.rating),
    sort: row => row.rating
  },
  {
    label: t("league.stats.strength.open"),
    text: row => n(row.openHome + row.openAway),
    sort: row => row.openHome + row.openAway
  },
  {
    label: t("league.stats.strength.openHome"),
    text: row => n(row.openHome)
  },
  {
    label: t("league.stats.strength.opponents"),
    text: row => percent(row.opponents),
    sort: row => row.opponents
  }
]);

const course = computed(() => courseStats(league));
const courseColumns = computed(() =>
  course.value.rounds.map((round, i): StatColumn<Course["teams"][number]> => ({
    label: String(round),
    text: team => String(team.ranks[i])
  }))
);

const records = computed(() => recordStats(league));

const spread = computed(() => spreadStats(league));
const spreadRows = computed(() => {
  const { home, draw, away, scores } = spread.value;
  return [
    [
      { label: t("league.stats.spread.home"), count: home },
      ...(draw > 0 || (isGoals.value && league.mode.draws)
        ? [{ label: t("league.stats.spread.draw"), count: draw }]
        : []),
      { label: t("league.stats.spread.away"), count: away }
    ],
    scores.map(({ score, count }) => ({ label: score, count }))
  ].filter(rows => rows.length > 0);
});

const note = computed(() => {
  switch (section) {
    case "attack":
      return t(`league.stats.attack.${isGoals.value ? "perGame" : "perSet"}`, {
        unit: unitName.value
      });
    case "course":
      return t(`league.stats.course.${print ? "printNote" : "note"}`);
    case "spread":
      return spread.value.forfeits > 0
        ? t("league.stats.spread.forfeits", spread.value.forfeits)
        : "";
    case "records":
      return "";
    default:
      return t(`league.stats.${section}.note`);
  }
});
</script>

<style scoped>
p {
  margin: 0 0 8px;
}
.note {
  margin: 10px 0 0;
  font-size: 0.86em;
  color: #546e7a;
}
.outcome {
  display: inline-block;
  width: 1.7em;
  margin-left: 3px;
  line-height: 1.7;
  text-align: center;
  font-size: 0.9em;
  font-weight: 700;
  border: 1px solid #90a4ae;
  border-radius: 4px;
  print-color-adjust: exact;
}
.outcome.win {
  color: white;
  background: var(--q-positive);
  border-color: var(--q-positive);
}
.outcome.draw {
  background: #eceff1;
}
.outcome.loss {
  color: var(--q-negative);
  border-color: var(--q-negative);
}
.bar {
  display: inline-block;
  width: 90px;
  height: 8px;
  margin-right: 8px;
  background: #eceff1;
  border-radius: 4px;
  print-color-adjust: exact;
}
.bar span,
.fill {
  display: block;
  height: 100%;
  background: var(--q-primary);
  border-radius: 0 4px 4px 0;
  print-color-adjust: exact;
}
.minis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1em 1.4em;
}
.mini {
  break-inside: avoid;
  min-width: 0;
}
.mini-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}
.records {
  margin: 0;
}
dt {
  font-weight: 700;
}
dd {
  margin: 0 0 10px;
}
.detail {
  color: #546e7a;
}
.spread {
  width: 100%;
  border-collapse: collapse;
}
.spread + .spread {
  margin-top: 14px;
}
.spread th,
.spread td {
  padding: 3px 8px 3px 0;
  text-align: right;
  white-space: nowrap;
}
.spread th {
  width: 130px;
  text-align: left;
  font-weight: 400;
}
.spread td:nth-child(n + 3) {
  width: 56px;
}
.fill {
  height: 14px;
}
</style>
