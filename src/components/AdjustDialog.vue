<template>
  <q-dialog v-model="open" @before-show="reset">
    <q-card class="dialog">
      <q-card-section class="text-h6">{{ t("live.adjust") }}</q-card-section>
      <q-card-section class="q-pt-none stack scroll-area">
        <q-option-group v-model="measure" :options="measures" type="radio" />
        <div class="text-body2 text-grey-8">
          {{ t(`live.measures.${measure}Hint`) }}
        </div>

        <div v-if="measure !== 'spread'" class="row q-col-gutter-sm">
          <NumberInput
            v-model="delay"
            class="col-6"
            dense
            :min="0"
            :max="600"
            :label="t('live.delayLabel')"
          />
          <q-select
            v-if="measure === 'shift'"
            v-model="court"
            class="col-6"
            outlined
            dense
            emit-value
            map-options
            :options="courtOptions"
            :label="t('live.scope')"
          />
        </div>

        <template v-if="measure === 'shorten'">
          <div v-for="part in parts" :key="part.phase">
            <div class="text-subtitle2">
              {{
                t(
                  part.phase === "group"
                    ? "format.groupMode"
                    : "format.knockoutMode"
                )
              }}
              <span class="text-grey-8">
                {{ t("live.openCount", part.count) }}
              </span>
            </div>
            <div class="row q-col-gutter-sm">
              <NumberInput
                class="col-4"
                dense
                :model-value="part.mode.sets"
                :min="1"
                :max="part.original.sets"
                :label="
                  t(
                    part.original.kind === 'bestOf'
                      ? 'format.setsToWin'
                      : part.original.kind === 'goals'
                        ? 'format.periods'
                        : 'format.sets'
                  )
                "
                @update:model-value="sets => edit(part.phase, { sets })"
              />
              <NumberInput
                v-if="['timed', 'goals'].includes(part.original.kind)"
                class="col-4"
                dense
                :model-value="part.mode.setMinutes"
                :min="1"
                :max="120"
                :label="
                  part.original.kind === 'goals'
                    ? t('format.periodMinutes')
                    : t('format.setMinutes')
                "
                @update:model-value="
                  setMinutes => edit(part.phase, { setMinutes })
                "
              />
              <NumberInput
                class="col-4"
                dense
                :model-value="part.mode.minutes"
                :min="5"
                :max="240"
                :label="t('format.minutes')"
                @update:model-value="minutes => edit(part.phase, { minutes })"
              />
            </div>
          </div>
          <div v-if="parts.length === 0">{{ t("live.nothingToShorten") }}</div>
          <q-banner v-if="isUnfair" dense rounded class="bg-amber-2">
            {{ t("live.unfair") }}
          </q-banner>
        </template>

        <template v-if="measure === 'spread'">
          <div class="row items-center q-gutter-sm">
            <q-checkbox
              v-for="n in courtCount"
              :key="n"
              v-model="courts"
              dense
              :val="n"
              :label="t('plan.court', { n })"
            />
          </div>
          <div class="row q-col-gutter-sm items-center">
            <TimeInput
              v-model="from"
              immediate
              class="col-6"
              :label="t('live.from')"
            />
            <div class="col-6">
              <q-btn
                no-caps
                outline
                color="primary"
                icon="auto_awesome"
                :loading="working"
                :disable="courts.length === 0"
                :label="t('live.propose')"
                @click="propose"
              />
            </div>
          </div>
          <q-banner v-if="failure" dense rounded class="bg-red-1 text-negative">
            {{ t(`live.failures.${failure}`) }}
          </q-banner>
        </template>

        <div v-if="result" class="stack" role="status">
          <div class="row q-gutter-md numbers">
            <div>
              <div class="text-caption text-grey-8">{{ t("live.oldEnd") }}</div>
              {{ endOfPlan(store.current!) }}
            </div>
            <div>
              <div class="text-caption text-grey-8">{{ t("live.newEnd") }}</div>
              <strong>{{ endOfPlan(result) }}</strong>
            </div>
            <div>
              <div class="text-caption text-grey-8">
                {{ t("live.changed") }}
              </div>
              {{ changes.length }}
            </div>
          </div>
          <q-banner v-if="problems.length > 0" dense rounded class="bg-amber-2">
            <div v-for="problem in problems.slice(0, 5)" :key="problem">
              {{ problem }}
            </div>
            <div v-if="problems.length > 5">
              {{ t("plan.more", { n: problems.length - 5 }) }}
            </div>
          </q-banner>
          <table v-if="changes.length > 0" class="changes">
            <tbody>
              <tr v-for="change in changes" :key="change.match.id">
                <td>{{ t("match.number", { n: change.match.number }) }}</td>
                <td class="pairing">
                  {{ placeName(change.match.slots[0]) }}
                  {{ t("match.versus") }}
                  {{ placeName(change.match.slots[1]) }}
                </td>
                <td class="numbers">{{ placeText(change.from) }}</td>
                <td class="numbers text-weight-bold">
                  {{ change.to ? placeText(change.to) : t("live.dropped") }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
        <q-btn
          unelevated
          no-caps
          color="primary"
          :disable="!result"
          :label="t('live.apply')"
          @click="apply"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";

import NumberInput from "@/components/NumberInput.vue";
import TimeInput from "@/components/TimeInput.vue";
import { useLabels } from "@/composables/useLabels";
import { usePlanProblems } from "@/composables/usePlanProblems";
import {
  openMatches,
  planChanges,
  redistribute,
  shiftPlan,
  shortenable,
  shortenPlan,
  type RedistributeResult,
  type Shortened
} from "@/domain/live";
import { summarizePlan, type Place } from "@/domain/plan";
import { absolute, startOf } from "@/domain/time";
import type { Match, PlayMode, Tournament } from "@/domain/types";
import { matchMode } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

/** Verschieben, kürzen oder neu verteilen, immer erst als Vorschlag */
const open = defineModel<boolean>({ required: true });
const { suggested, time } = defineProps<{
  /** Geschätzter Verzug in Minuten */
  suggested: number;
  time: number | null;
}>();
const { t } = useI18n();
const store = useTournamentStore();
const { placeName, dayTime, duration } = useLabels();
const { newProblems, problemText, isOvertime } = usePlanProblems();

type Measure = "shift" | "shorten" | "spread";
type Phase = Match["phase"];
const measure = ref<Measure>("shift");
const measures = (["shift", "shorten", "spread"] as const).map(value => ({
  value,
  label: t(`live.measures.${value}`)
}));

const delay = ref(0);
const court = ref<number | null>(null);
const courts = ref<number[]>([]);
const from = ref(0);
const edits = ref<Partial<Record<Phase, Partial<PlayMode>>>>({});
/** Zeitpunkt beim Öffnen, damit sich die Vorschau nicht von selbst ändert */
const openedAt = ref<number | null>(null);

const courtCount = computed(() => store.current?.courts ?? 0);
const courtOptions = computed(() => [
  { value: null, label: t("live.allCourts") },
  ...Array.from({ length: courtCount.value }, (_, i) => ({
    value: i + 1,
    label: t("plan.court", { n: i + 1 })
  }))
]);
const next = computed(
  () => store.current && openMatches(store.current)[0]?.entry
);

const roundUp = (minutes: number) => Math.ceil(minutes / 5) * 5;

function reset() {
  measure.value = "shift";
  openedAt.value = time;
  delay.value = roundUp(suggested);
  court.value = null;
  courts.value = Array.from({ length: courtCount.value }, (_, i) => i + 1);
  edits.value = {};
  const start = next.value ? startOf(next.value) : 0;
  from.value =
    roundUp(Math.max(start, time ?? 0)) - absolute(next.value?.day ?? 0, 0);
  proposal.value = null;
  failure.value = null;
}

const parts = computed(() => {
  const tournament = store.current;
  if (!tournament || !open.value) return [];
  const matches = shortenable(tournament, openedAt.value);
  return (["group", "knockout"] as const).flatMap(phase => {
    const mine = matches.filter(m => m.phase === phase);
    if (!mine[0]) return [];
    const original = matchMode(tournament, mine[0]);
    return {
      phase,
      count: mine.length,
      original,
      mode: { ...original, ...edits.value[phase] }
    };
  });
});
const edit = (phase: Phase, change: Partial<PlayMode>) =>
  (edits.value = {
    ...edits.value,
    [phase]: { ...edits.value[phase], ...change }
  });
/** Innerhalb einer Gruppe sind dann nicht alle Spiele gleich lang */
const isUnfair = computed(
  () =>
    !!edits.value.group &&
    !!store.current?.draw?.matches.some(
      m => m.phase === "group" && store.current!.results[m.id]
    )
);

const working = ref(false);
const failure = ref<Exclude<RedistributeResult, "ok"> | null>(null);
const proposal = shallowRef<Tournament | null>(null);
watch([courts, from, () => store.current], () => {
  proposal.value = null;
  failure.value = null;
});

async function propose() {
  working.value = true;
  // Erst die Anzeige aktualisieren, dann rechnen
  await new Promise(resolve => setTimeout(resolve, 50));
  let outcome: RedistributeResult = "impossible";
  const draft = store.preview(copy => {
    outcome = redistribute(
      copy,
      {
        from: absolute(next.value?.day ?? 0, from.value),
        courts: courts.value,
        time: openedAt.value
      },
      Math.random,
      { tries: 3000, maxMs: 1200 }
    );
  });
  working.value = false;
  const done = outcome as RedistributeResult;
  proposal.value = done === "ok" ? draft : null;
  failure.value = done === "ok" ? null : done;
}

const result = computed((): Tournament | null => {
  if (!open.value || !store.current?.plan) return null;
  if (measure.value === "spread") return proposal.value;
  if (measure.value === "shift")
    return delay.value > 0
      ? store.preview(draft => shiftPlan(draft, delay.value, court.value))
      : null;
  const changes: Shortened = {};
  for (const { phase, mode } of parts.value) {
    const { sets, setMinutes, minutes } = mode;
    if (edits.value[phase]) changes[phase] = { sets, setMinutes, minutes };
  }
  if (Object.keys(changes).length === 0) return null;
  return store.preview(draft =>
    shortenPlan(draft, changes, delay.value, openedAt.value)
  );
});

const changes = computed(() =>
  result.value ? planChanges(store.current!, result.value) : []
);
const problems = computed(() => {
  const next = result.value;
  if (!next) return [];
  const overtime = summarizePlan(next)?.overtime ?? 0;
  const texts = newProblems(next)
    .filter(problem => !isOvertime(next, problem))
    .map(problemText);
  return [
    ...(overtime > 0
      ? [t("live.overtime", { duration: duration(overtime) })]
      : []),
    ...new Set(texts)
  ];
});

function endOfPlan(tournament: Tournament): string {
  const last = summarizePlan(tournament)?.last;
  return last ? dayTime(last.day, last.minute) : "";
}
const placeText = (place: Place | null) =>
  place
    ? `${dayTime(place.day, place.start)}, ${t("plan.court", { n: place.court })}`
    : "";

function apply() {
  const chosen = result.value;
  if (!chosen) return;
  store.change(draft => {
    draft.plan = structuredClone(chosen.plan);
    draft.matchModes = structuredClone(chosen.matchModes);
  });
  open.value = false;
}
</script>

<style scoped>
.dialog {
  width: 760px;
  max-width: 95vw;
}
.scroll-area {
  max-height: 70vh;
  overflow: auto;
}
.scroll-area > *,
.scroll-area .stack > * {
  flex-shrink: 0;
}
.changes {
  width: 100%;
  border-collapse: collapse;
}
.changes td {
  padding: 4px 8px 4px 0;
  border-top: 1px solid rgb(0 0 0 / 12%);
  white-space: nowrap;
}
.changes .pairing {
  width: 100%;
  white-space: normal;
}
</style>
