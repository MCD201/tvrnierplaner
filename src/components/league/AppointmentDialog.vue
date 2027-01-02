<template>
  <q-dialog
    :model-value="fixture !== null"
    @update:model-value="emit('close')"
    @before-show="reset"
  >
    <q-card v-if="fixture" style="width: 520px">
      <q-form @submit="save">
        <q-card-section>
          <div class="text-caption text-grey-8">
            {{ t("match.number", { n: fixture.number }) }} ·
            {{ t("league.schedule.round", { n: fixture.round }) }} ·
            {{ venueName(fixture) }}
          </div>
          <div class="text-h6">
            {{
              t("prints.between", {
                a: teamName(fixture.home),
                b: teamName(fixture.away)
              })
            }}
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <div class="row q-col-gutter-sm">
            <DateInput
              v-model="date"
              immediate
              class="col-7"
              :label="t('league.appointment.date')"
            />
            <TimeInput
              v-model="start"
              immediate
              class="col-5"
              :label="t('league.appointment.start')"
            />
          </div>
          <div class="q-mt-md" style="min-height: 44px" role="status">
            <div v-if="!date" class="text-grey-8">
              {{ t("league.appointment.none") }}
            </div>
            <template v-else>
              <div v-for="line in problems" :key="line" class="text-negative">
                {{ line }}
              </div>
              <div v-if="isOffHome" class="text-accent">
                {{
                  t("league.appointment.offHome", {
                    team: teamName(fixture.home)
                  })
                }}
              </div>
              <div
                v-if="problems.length === 0 && !isOffHome"
                class="text-positive"
              >
                {{ t("league.appointment.fits") }}
              </div>
            </template>
          </div>
          <q-toggle
            v-if="original"
            v-model="isMove"
            :label="t('league.appointment.asMove')"
          />
          <div v-if="original" class="text-caption text-grey-8">
            {{
              t("league.appointment.asMoveHint", { date: momentName(original) })
            }}
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <div class="text-subtitle2">
            {{ t("league.appointment.suggestions") }}
          </div>
          <div v-if="suggestions.length === 0" class="text-body2 text-grey-8">
            {{ t("league.appointment.noSuggestions") }}
          </div>
          <q-list v-else dense class="suggestions">
            <q-item
              v-for="item in suggestions"
              :key="`${item.date} ${item.start}`"
              clickable
              :active="item.date === date && item.start === start"
              active-class="bg-blue-1 text-black"
              @click="pick(item)"
            >
              <q-item-section>
                <q-item-label class="numbers">
                  {{ momentName(item) }}
                </q-item-label>
                <q-item-label v-if="drawbacks(item)" caption>
                  {{ drawbacks(item) }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
        <q-card-actions>
          <q-btn
            v-if="appointmentOf(fixture)"
            flat
            no-caps
            color="negative"
            :label="t('league.appointment.remove')"
            @click="remove"
          />
          <q-space />
          <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            :disable="!date"
            :label="t('league.appointment.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import DateInput from "@/components/DateInput.vue";
import TimeInput from "@/components/TimeInput.vue";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { isHomeTime, leagueProblems } from "@/domain/league/check";
import { isRunning } from "@/domain/league/status";
import { suggestDates, type DateSuggestion } from "@/domain/league/suggest";
import type { Appointment, Fixture, League } from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

const { fixture } = defineProps<{ fixture: Fixture | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useLeagueStore();
const {
  teamName,
  teamList,
  venueName,
  appointmentOf,
  momentName,
  problemText
} = useLeagueLabels();

const date = ref<string | null>(null);
const start = ref(0);
/** Der alte Termin bleibt sichtbar */
const isMove = ref(false);
const original = computed(
  () =>
    (fixture && store.current?.moved[fixture.id]) ??
    (fixture && appointmentOf(fixture)) ??
    null
);

function reset() {
  if (!fixture) return;
  const at = appointmentOf(fixture);
  const home = store.current?.teams.find(team => team.id === fixture.home);
  date.value = at?.date ?? null;
  start.value = at?.start ?? home?.homeTimes[0]?.start ?? 18 * 60;
  const league = store.current;
  // Vor dem ersten Aushang ist eine Änderung noch keine Verlegung
  isMove.value =
    !!league &&
    (!!league.moved[fixture.id] ||
      league.notice.revision > 0 ||
      isRunning(league));
}

const isSame = (a: Appointment, b: Appointment) =>
  a.date === b.date && a.start === b.start;

function setAppointment(league: League, next: Appointment | null) {
  const { id } = fixture!;
  const old = league.moved[id] ?? league.appointments[id];
  if (next) league.appointments[id] = next;
  else delete league.appointments[id];
  if (isMove.value && old && !(next && isSame(old, next)))
    league.moved[id] = { ...old };
  else delete league.moved[id];
}

function apply(league: League) {
  if (fixture && date.value)
    setAppointment(league, { date: date.value, start: start.value });
}

const suggestions = computed(() => {
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return fixture && store.current
    ? suggestDates(store.current, fixture, today.toISOString().slice(0, 10))
    : [];
});
const drawbacks = ({ sameWeek, shortRest }: DateSuggestion) =>
  [
    ...(sameWeek.length > 0
      ? [t("league.appointment.sameWeek", { teams: teamList(sameWeek) })]
      : []),
    ...(shortRest.length > 0
      ? [t("league.appointment.shortRest", { teams: teamList(shortRest) })]
      : [])
  ].join(" · ");

function pick(item: Appointment) {
  date.value = item.date;
  start.value = item.start;
}

const problems = computed(() =>
  fixture && date.value
    ? leagueProblems(store.preview(apply))
        .filter(problem => problem.fixtureId === fixture.id)
        .map(problemText)
    : []
);
const isOffHome = computed(
  () =>
    !!fixture &&
    !!date.value &&
    !!store.current &&
    !isHomeTime(store.current, fixture, {
      date: date.value,
      start: start.value
    })
);

function save() {
  if (!date.value) return;
  store.change(apply);
  emit("close");
}

function remove() {
  store.change(league => setAppointment(league, null));
  emit("close");
}
</script>

<style scoped>
.suggestions {
  margin: 4px -16px 0;
}
</style>
