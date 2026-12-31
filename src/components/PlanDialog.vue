<template>
  <q-dialog :model-value="matchId !== null" @hide="emit('close')">
    <q-card v-if="match && place" style="width: 460px">
      <q-card-section>
        <div class="text-h6">
          {{ t("match.number", { n: match.number }) }}, {{ matchTitle(match) }}
        </div>
        <div>
          {{ placeName(match.slots[0]) }} {{ t("match.versus") }}
          {{ placeName(match.slots[1]) }}
        </div>
      </q-card-section>
      <q-card-section class="q-pt-none stack">
        <q-select
          v-if="days.length > 1"
          v-model="place.day"
          outlined
          dense
          emit-value
          map-options
          :label="t('plan.dayLabel')"
          :options="days"
        />
        <div class="row q-col-gutter-sm">
          <TimeInput
            v-model="place.start"
            immediate
            class="col-6"
            :label="t('plan.time')"
          />
          <q-select
            v-model="place.court"
            class="col-6"
            outlined
            dense
            emit-value
            map-options
            :label="t('plan.courtLabel')"
            :options="courts"
          />
        </div>
        <q-select
          v-if="tournament.teams.length > 2"
          outlined
          dense
          emit-value
          map-options
          :label="t('plan.refereeLabel')"
          :options="referees"
          :model-value="refereeKey"
          @update:model-value="(key: string) => (picked = key)"
        />
        <q-banner v-if="problems.length > 0" rounded dense class="bg-amber-2">
          <div v-for="problem in problems" :key="problem">{{ problem }}</div>
        </q-banner>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
        <q-btn
          v-close-popup
          unelevated
          no-caps
          color="primary"
          :label="t('result.save')"
          @click="store.change(apply)"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import TimeInput from "@/components/TimeInput.vue";
import { useLabels } from "@/composables/useLabels";
import { usePlanProblems } from "@/composables/usePlanProblems";
import {
  moveMatch,
  refereeOptions,
  setReferee,
  type Place
} from "@/domain/plan";
import { slotKey } from "@/domain/slots";
import type { Tournament } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

const { matchId } = defineProps<{ matchId: string | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useTournamentStore();
const { matchTitle, placeName, dayName } = useLabels();
const { check, newProblems, problemText } = usePlanProblems();

const tournament = computed(() => store.current!);
const match = computed(() =>
  tournament.value.draw?.matches.find(m => m.id === matchId)
);
const entry = computed(() =>
  matchId ? tournament.value.plan?.entries[matchId] : undefined
);
const place = ref<Place | null>(null);
/** Von Hand gewähltes Schiedsgericht, sonst rückt bei Bedarf eines nach */
const picked = ref<string | null>(null);

watch(
  () => matchId,
  () => {
    picked.value = null;
    place.value = entry.value
      ? {
          day: entry.value.day,
          start: entry.value.start,
          court: entry.value.court
        }
      : null;
  }
);

function move(draft: Tournament) {
  const now = draft.plan!.entries[matchId!]!;
  const { day, start, court } = place.value!;
  if (now.day !== day || now.start !== start || now.court !== court)
    moveMatch(draft, matchId!, { day, start, court }, store.view?.resolve);
}

const moved = computed(() =>
  entry.value && place.value ? store.preview(move) : null
);
const options = computed(() =>
  moved.value && matchId
    ? refereeOptions(moved.value, matchId, store.view?.resolve)
    : []
);
const suggested = computed(
  () => (matchId && moved.value?.plan?.entries[matchId]?.referee) || null
);
const refereeKey = computed(
  () => picked.value ?? (suggested.value ? slotKey(suggested.value) : "")
);

const referees = computed(() => {
  const list = options.value.map(({ slot, count }) => ({
    value: slotKey(slot),
    label: t("plan.refereeOption", { team: placeName(slot) }, count)
  }));
  const current = suggested.value;
  if (current && !list.some(option => option.value === slotKey(current)))
    list.unshift({ value: slotKey(current), label: placeName(current) });
  return [...list, { value: "", label: t("plan.noReferee") }];
});

function apply(draft: Tournament) {
  move(draft);
  if (picked.value === null) return;
  const slot = options.value.find(o => slotKey(o.slot) === picked.value)?.slot;
  if (slot || picked.value === "") setReferee(draft, matchId!, slot ?? null);
}

/** Bestehende Probleme dieses Spiels und alles, was neu dazukommt */
const problems = computed(() => {
  if (!moved.value) return [];
  const next = store.preview(apply);
  const own = check(next).filter(p => p.matchId === matchId);
  return [...new Set([...own, ...newProblems(next)].map(problemText))];
});

const days = computed(() =>
  tournament.value.days.map((_, value) => ({ value, label: dayName(value) }))
);
const courts = computed(() =>
  Array.from({ length: tournament.value.courts }, (_, i) => ({
    value: i + 1,
    label: t("plan.court", { n: i + 1 })
  }))
);
</script>
