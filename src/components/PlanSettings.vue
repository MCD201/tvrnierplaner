<template>
  <div class="stack">
    <div
      v-for="(day, i) in tournament.days"
      :key="i"
      class="row q-col-gutter-sm items-start"
    >
      <div v-if="tournament.days.length > 1" class="col-12 row items-center">
        <div class="text-subtitle2 col">{{ t("plan.day", { n: i + 1 }) }}</div>
        <q-btn
          flat
          round
          dense
          icon="close"
          :aria-label="t('plan.removeDay', { n: i + 1 })"
          @click="removeDay(i)"
        />
      </div>
      <q-input
        class="col-12 col-sm-4"
        outlined
        dense
        stack-label
        type="date"
        hide-bottom-space
        :label="t('plan.date')"
        :model-value="day.date"
        @change="(date: string) => setDate(i, date)"
      />
      <TimeInput
        class="col-6 col-sm-4"
        :label="t('plan.from')"
        :model-value="day.from"
        @update:model-value="from => setFrom(i, from)"
      />
      <TimeInput
        class="col-6 col-sm-4"
        :label="t('plan.to')"
        :model-value="day.to"
        :min="day.from + 5"
        @update:model-value="to => changeDay(i, x => (x.to = to))"
      />
      <template v-for="(pause, j) in day.breaks" :key="j">
        <TimeInput
          class="col-5 col-sm-4 offset-sm-4"
          :label="t('plan.pauseFrom')"
          :model-value="pause.from"
          @update:model-value="from => movePause(i, j, from)"
        />
        <div class="col-7 col-sm-4 row no-wrap items-center">
          <TimeInput
            class="col"
            :label="t('plan.pauseTo')"
            :model-value="pause.to"
            :min="pause.from + 5"
            @update:model-value="
              to => changeDay(i, x => (x.breaks[j]!.to = to))
            "
          />
          <q-btn
            flat
            round
            dense
            icon="close"
            :aria-label="t('plan.removePause')"
            @click="changeDay(i, x => x.breaks.splice(j, 1))"
          />
        </div>
      </template>
      <div class="col-12">
        <q-btn
          flat
          dense
          no-caps
          color="primary"
          icon="add"
          :label="t('plan.addPause')"
          @click="addPause(i)"
        />
      </div>
    </div>
    <q-btn
      class="self-start"
      flat
      dense
      no-caps
      color="primary"
      icon="add"
      :label="t('plan.addDay')"
      @click="addDay"
    />
    <q-banner v-if="wrongOrder" rounded dense class="bg-red-1 text-negative">
      {{ t("plan.dateOrder") }}
    </q-banner>

    <q-separator />
    <q-select
      v-if="
        tournament.days.length > 1 &&
        tournament.format.kind === 'groupsKnockout'
      "
      outlined
      dense
      emit-value
      map-options
      :label="t('plan.knockoutDay')"
      :options="dayOptions"
      :model-value="tournament.planning.knockoutDay"
      @update:model-value="
        (knockoutDay: number) => changeRules({ knockoutDay })
      "
    />
    <NumberInput
      dense
      :label="t('plan.minRest')"
      :model-value="tournament.planning.minRest"
      :min="0"
      :max="240"
      @update:model-value="minRest => changeRules({ minRest })"
    />
    <q-toggle
      v-if="hasKnockoutPhase(tournament.format)"
      :label="t('plan.finalAlone')"
      :model-value="tournament.planning.finalAlone"
      @update:model-value="(finalAlone: boolean) => changeRules({ finalAlone })"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import NumberInput from "@/components/NumberInput.vue";
import TimeInput from "@/components/TimeInput.vue";
import { useConfirm } from "@/composables/useConfirm";
import { useLabels } from "@/composables/useLabels";
import { DAY } from "@/domain/time";
import {
  hasKnockoutPhase,
  type PlanningRules,
  type Tournament,
  type TournamentDay
} from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

const { tournament } = defineProps<{ tournament: Tournament }>();
const { t } = useI18n();
const store = useTournamentStore();
const confirm = useConfirm();
const { dayName } = useLabels();
const LAST = DAY - 1;

const changeDay = (i: number, apply: (day: TournamentDay) => void) =>
  store.change(draft => apply(draft.days[i]!));

const changeRules = (rules: Partial<PlanningRules>) =>
  store.change(draft => Object.assign(draft.planning, rules));

const setDate = (i: number, date: string) =>
  changeDay(i, day => (day.date = date || null));

/** Ein Beginn nach dem bisherigen Ende schiebt das Ende mit */
const setFrom = (i: number, from: number) =>
  changeDay(i, day => {
    const length = day.to - day.from;
    day.from = Math.min(from, LAST - 5);
    if (day.to <= day.from) day.to = Math.min(LAST, day.from + length);
  });

const movePause = (i: number, j: number, from: number) =>
  changeDay(i, day => {
    const pause = day.breaks[j]!;
    const length = pause.to - pause.from;
    pause.from = Math.min(from, LAST - 5);
    pause.to = Math.min(LAST, pause.from + length);
  });

const addPause = (i: number) =>
  changeDay(i, day => {
    const from = Math.max(12 * 60, day.breaks.at(-1)?.to ?? 0, day.from);
    day.breaks.push(
      from + 60 <= LAST ? { from, to: from + 60 } : { from: 720, to: 780 }
    );
  });

const addDay = () =>
  store.change(draft => {
    const { from, to } = draft.days.at(-1)!;
    draft.days.push({ date: null, from, to, breaks: [] });
  });

async function removeDay(i: number) {
  if (
    tournament.plan &&
    !(await confirm(
      t("plan.removeDayTitle"),
      t("plan.removeDayText"),
      t("plan.removeDay", { n: i + 1 })
    ))
  )
    return;
  store.change(draft => {
    draft.days.splice(i, 1);
    draft.planning.knockoutDay = Math.min(
      draft.planning.knockoutDay,
      draft.days.length - 1
    );
    draft.plan = null;
  });
}

const dayOptions = computed(() =>
  tournament.days.map((_, value) => ({ value, label: dayName(value) }))
);
const wrongOrder = computed(() => {
  const dates = tournament.days.flatMap(day => day.date ?? []);
  return dates.some((date, i) => i > 0 && date <= dates[i - 1]!);
});
</script>
