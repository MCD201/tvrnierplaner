<template>
  <q-card flat bordered>
    <q-card-section class="row items-center q-pb-sm">
      <h2 class="text-h6 q-my-none col">{{ title }}</h2>
      <span class="text-caption text-grey-8 numbers">
        {{
          group.complete
            ? t("tables.complete")
            : t("tables.progress", { played: group.played, total: group.total })
        }}
      </span>
    </q-card-section>

    <q-card-section v-if="group.complete && group.ties.length > 0">
      <q-banner
        v-for="tie in group.ties"
        :key="tie.join()"
        rounded
        class="bg-amber-2"
      >
        {{ t("tables.tie", { teams: names(tie) }) }}
        <template #action>
          <q-btn
            unelevated
            no-caps
            color="primary"
            :label="t('tables.enterLot')"
            @click="emit('lot', tie)"
          />
        </template>
      </q-banner>
    </q-card-section>

    <q-markup-table flat dense class="numbers">
      <thead>
        <tr>
          <th class="text-right rank">{{ t("tables.rank") }}</th>
          <th class="text-left">{{ t("tables.team") }}</th>
          <th class="text-right">{{ t("tables.points") }}</th>
          <th class="text-right">{{ t("tables.played") }}</th>
          <th class="text-right">
            <abbr :title="t('tables.recordTitle')">
              {{ t("tables.record") }}
            </abbr>
          </th>
          <th v-if="isSwiss" class="text-right">
            <abbr :title="t('tables.opponentsTitle')">
              {{ t("tables.opponents") }}
            </abbr>
          </th>
          <th v-if="!isGoals" class="text-right">{{ t("tables.sets") }}</th>
          <th class="text-right">{{ unitName }}</th>
          <th v-if="chanceText" class="text-right">
            <abbr :title="t('league.chances.title')">
              {{ t("league.chances.column") }}
            </abbr>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in group.rows"
          :key="row.teamId"
          :class="{ qualified: isQualified(row) }"
        >
          <td class="text-right rank">{{ row.rank }}</td>
          <td class="text-left team"
            >{{ teamName(row.teamId) }}
            <span v-if="group.out.has(row.teamId)" class="text-grey-8">
              ({{ isLeague ? t("league.withdraw.out") : t("withdraw.out") }})
            </span>
          </td>
          <td class="text-right text-weight-bold">{{ n(row.points) }}</td>
          <td class="text-right">{{ row.played }}</td>
          <td class="text-right">
            {{ row.wins }}-{{ row.draws }}-{{ row.losses }}
          </td>
          <td v-if="isSwiss" class="text-right">{{ n(row.opponentPoints) }}</td>
          <td v-if="!isGoals" class="text-right"
            >{{ row.setsWon }}:{{ row.setsLost }}</td
          >
          <td class="text-right">{{ row.ballsWon }}:{{ row.ballsLost }}</td>
          <td v-if="chanceText" class="text-right text-weight-medium">
            {{ chanceText(row.teamId) }}
          </td>
        </tr>
      </tbody>
    </q-markup-table>

    <q-card-section
      v-if="qualifiers > 0 || lotted.length > 0 || note || chanceText"
      class="text-caption text-grey-8"
    >
      <div v-if="note" class="note">{{ note }}</div>
      <div v-if="chanceText">{{ t("league.chances.note") }}</div>
      <div v-if="qualifiers > 0">
        <span class="legend" /> {{ t("tables.qualifies") }}
      </div>
      <div v-for="lot in lotted" :key="lot.join()">
        {{ t("tables.lotted", { teams: names(lot) }) }}
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          color="primary"
          :label="t('tables.redoLot')"
          @click="emit('lot', lot)"
        />
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useCompetition } from "@/composables/useCompetition";
import { useSport } from "@/composables/useSport";
import type { TableRow } from "@/domain/table";
import type { GroupView } from "@/domain/view";

const {
  group,
  qualifiers,
  note = ""
} = defineProps<{
  group: Omit<GroupView, "groupId">;
  title: string;
  /** So viele Plätze führen in die Hauptrunde, 0 ohne K.-o.-Runde */
  qualifiers: number;
  note?: string;
  /** Wahrscheinlichkeit für die Play-offs, ohne Angabe fehlt die Spalte */
  chanceText?: ((teamId: string) => string) | undefined;
}>();
const emit = defineEmits<{ lot: [teamIds: string[]] }>();
const { t, n } = useI18n();
const { teamName, isLeague } = useCompetition();
const { isGoals, isSwiss, unitName } = useSport();

const names = (teamIds: string[]) => teamIds.map(teamName).join(", ");
/** Bei Gleichstand nur, wenn alle Gleichplatzierten weiterkommen */
const isQualified = (row: TableRow) =>
  !group.out.has(row.teamId) &&
  group.rows.filter(other => other.rank <= row.rank).length <= qualifiers;

const lotted = computed(() => (group.complete ? group.lotted : []));
</script>

<style scoped>
.rank {
  width: 1%;
}
.team {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.note {
  white-space: pre-line;
}
.qualified .rank,
.legend {
  box-shadow: inset 4px 0 0 var(--q-secondary);
}
.legend {
  display: inline-block;
  width: 4px;
  height: 12px;
  margin-right: 4px;
  vertical-align: -1px;
}
abbr {
  text-decoration: none;
}
</style>
