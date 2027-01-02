<template>
  <q-dialog v-model="open" @before-show="reset">
    <q-card v-if="draft" style="width: 560px">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{ t("league.teams.edit") }}
        </q-card-section>
        <q-card-section class="q-pt-none stack">
          <q-input
            v-model="draft.name"
            outlined
            dense
            maxlength="60"
            :label="t('league.teams.name')"
          />
          <q-select
            v-model="draft.venueId"
            outlined
            dense
            emit-value
            map-options
            :options="venues"
            :label="t('league.teams.venue')"
          />
          <q-input
            v-if="draft.venueId === NEW"
            v-model="newVenue"
            outlined
            dense
            autofocus
            maxlength="60"
            :label="t('league.teams.newVenueName')"
          />
          <div>
            <div class="text-subtitle2">{{ t("league.teams.homeTimes") }}</div>
            <div class="text-caption text-grey-8">
              {{ t("league.teams.homeTimesHint") }}
            </div>
            <div
              v-for="(time, i) in draft.homeTimes"
              :key="i"
              class="row q-col-gutter-sm q-mt-xs items-center"
            >
              <q-select
                v-model="time.weekday"
                class="col-6"
                outlined
                dense
                emit-value
                map-options
                :options="weekdays"
                :label="t('league.teams.weekday')"
              />
              <TimeInput
                v-model="time.start"
                immediate
                class="col-4"
                :label="t('league.teams.start')"
              />
              <div class="col-2">
                <q-btn
                  flat
                  round
                  dense
                  icon="close"
                  :aria-label="t('league.teams.removeHomeTime')"
                  @click="draft.homeTimes.splice(i, 1)"
                />
              </div>
            </div>
            <q-btn
              flat
              dense
              no-caps
              color="primary"
              icon="add"
              class="q-mt-xs"
              :label="t('league.teams.addHomeTime')"
              @click="addHomeTime"
            />
          </div>
          <BlockedDates
            ref="blocked"
            v-model="draft.blocked"
            :title="t('league.teams.blocked')"
          />
        </q-card-section>
        <q-card-actions>
          <q-btn
            v-if="!store.current?.fixtures"
            flat
            no-caps
            color="negative"
            :label="t('league.teams.remove')"
            @click="remove"
          />
          <q-btn
            v-else
            flat
            no-caps
            color="negative"
            :label="
              isOut
                ? t('league.withdraw.reinstate')
                : t('league.withdraw.action')
            "
            @click="withdraw"
          />
          <q-space />
          <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            :disable="
              !draft.name.trim() || (draft.venueId === NEW && !newVenue.trim())
            "
            :label="t('league.teams.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { uid } from "quasar";
import { computed, nextTick, ref } from "vue";
import { useI18n } from "vue-i18n";

import BlockedDates from "@/components/league/BlockedDates.vue";
import TimeInput from "@/components/TimeInput.vue";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { LeagueTeam } from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

/** Auswahl "Neue Halle", die Halle entsteht beim Speichern */
const NEW = "new";

const open = defineModel<boolean>({ required: true });
const { team } = defineProps<{ team: LeagueTeam | null }>();
const emit = defineEmits<{ withdraw: [team: LeagueTeam] }>();
const { t } = useI18n();
const store = useLeagueStore();
const { weekdayName } = useLeagueLabels();

const draft = ref<LeagueTeam | null>(null);
const newVenue = ref("");
const blocked = ref<InstanceType<typeof BlockedDates>>();

function reset() {
  draft.value = team
    ? {
        ...team,
        homeTimes: team.homeTimes.map(time => ({ ...time })),
        blocked: [...team.blocked]
      }
    : null;
  newVenue.value = "";
}

const venues = computed(() => [
  ...(store.current?.venues ?? []).map(({ id, name }) => ({
    value: id,
    label: name
  })),
  { value: NEW, label: t("league.teams.newVenue") }
]);
const weekdays = Array.from({ length: 7 }, (_, value) => ({
  value,
  label: weekdayName(value)
}));

const addHomeTime = () =>
  draft.value?.homeTimes.push({ weekday: 5, start: 18 * 60 });

async function save() {
  blocked.value?.add();
  await nextTick();
  const next = JSON.parse(JSON.stringify(draft.value)) as LeagueTeam;
  next.name = next.name.trim();
  store.change(league => {
    if (next.venueId === NEW) {
      next.venueId = uid();
      league.venues.push({
        id: next.venueId,
        name: newVenue.value.trim(),
        address: "",
        fields: 1,
        blocked: []
      });
    }
    league.teams = league.teams.map(old => (old.id === next.id ? next : old));
  });
  open.value = false;
}

const isOut = computed(() => !!team && !!store.current?.withdrawals[team.id]);

function withdraw() {
  const { id } = team!;
  if (isOut.value)
    store.change(league => {
      delete league.withdrawals[id];
    });
  else emit("withdraw", team!);
  open.value = false;
}

function remove() {
  const id = team?.id;
  store.change(league => {
    league.teams = league.teams.filter(other => other.id !== id);
    league.penalties = league.penalties.filter(p => p.teamId !== id);
  });
  open.value = false;
}
</script>
