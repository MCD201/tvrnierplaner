<template>
  <q-dialog
    :model-value="fixture !== null"
    @update:model-value="emit('close')"
    @before-show="reset"
  >
    <q-card v-if="fixture" style="width: 460px">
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
import type { Fixture, League } from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

const { fixture } = defineProps<{ fixture: Fixture | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useLeagueStore();
const { teamName, venueName, appointmentOf, problemText } = useLeagueLabels();

const date = ref<string | null>(null);
const start = ref(0);

function reset() {
  if (!fixture) return;
  const at = appointmentOf(fixture);
  const home = store.current?.teams.find(team => team.id === fixture.home);
  date.value = at?.date ?? null;
  start.value = at?.start ?? home?.homeTimes[0]?.start ?? 18 * 60;
}

function apply(league: League) {
  if (fixture && date.value)
    league.appointments[fixture.id] = { date: date.value, start: start.value };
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
  const id = fixture!.id;
  store.change(league => {
    delete league.appointments[id];
  });
  emit("close");
}
</script>
