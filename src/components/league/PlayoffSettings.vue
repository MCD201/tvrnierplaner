<template>
  <q-card flat bordered>
    <q-card-section class="stack">
      <h2 class="text-h6 q-my-none">{{ t("league.tabs.playoffs") }}</h2>
      <q-toggle
        :model-value="!!playoffs"
        :label="t('league.playoffs.enable')"
        @update:model-value="toggle"
      />
      <template v-if="playoffs">
        <div>
          <div class="text-subtitle2 q-mb-xs">
            {{ t("league.playoffs.size") }}
          </div>
          <q-btn-toggle
            :model-value="playoffs.size"
            no-caps
            unelevated
            toggle-color="primary"
            color="grey-3"
            text-color="black"
            :options="sizes"
            @update:model-value="resize"
          />
        </div>
        <q-select
          v-for="(format, i) in playoffs.formats"
          :key="i"
          outlined
          dense
          emit-value
          map-options
          :model-value="format"
          :options="formats"
          :label="playoffRoundName(playoffs.formats.length - 1 - i)"
          @update:model-value="(next: PlayoffFormat) => setFormat(i, next)"
        />
        <div class="text-body2 text-grey-8">
          {{ t("league.playoffs.homeHint") }}
        </div>
        <div v-if="end && league?.to" class="text-body2">
          {{
            t("league.playoffs.reserved", {
              weeks: t("league.playoffs.weeks", reservedWeeks(league)),
              from: dateName(isoDate(dayNumber(end) + 1)),
              to: dateName(league.to)
            })
          }}
        </div>
        <q-banner v-if="overlap" dense rounded class="bg-amber-2">
          {{ t("league.playoffs.overlap") }}
        </q-banner>
      </template>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { dayNumber, isoDate } from "@/domain/league/dates";
import { createPlayoffs, overlapsSeason } from "@/domain/league/playoff-plan";
import { regularEnd, reservedWeeks } from "@/domain/league/playoffs";
import {
  PLAYOFF_FORMATS,
  type PlayoffFormat,
  type Playoffs
} from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

/** Einstellungen vor dem Beginn der Play-offs */
const { t } = useI18n();
const store = useLeagueStore();
const { dateName, playoffRoundName } = useLeagueLabels();

const league = computed(() => store.current);
const playoffs = computed(() => league.value?.playoffs);
const end = computed(() => league.value && regularEnd(league.value));
const overlap = computed(() => !!league.value && overlapsSeason(league.value));

const sizes = computed(() =>
  ([2, 4, 8] as const).map(value => ({
    value,
    label: t("league.playoffs.teams", { n: value }),
    disable: value > (league.value?.teams.length ?? 0)
  }))
);
const formats = PLAYOFF_FORMATS.map(value => ({
  value,
  label: t(`league.playoffs.formats.${value}`)
}));

const toggle = (on: boolean) =>
  store.change(draft => {
    draft.playoffs = on
      ? createPlayoffs(draft.teams.length >= 4 ? 4 : 2)
      : null;
  });
const resize = (size: Playoffs["size"]) =>
  store.change(draft => {
    draft.playoffs = createPlayoffs(size, draft.playoffs);
  });
const setFormat = (i: number, format: PlayoffFormat) =>
  store.change(draft => {
    draft.playoffs!.formats[i] = format;
  });
</script>
