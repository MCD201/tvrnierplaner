<template>
  <div v-if="league" class="row q-col-gutter-md">
    <div class="col-12 col-md-5 stack">
      <q-card flat bordered>
        <q-card-section class="stack">
          <h2 class="text-h6 q-my-none">{{ t("league.season.heading") }}</h2>
          <q-input
            outlined
            dense
            maxlength="80"
            :model-value="league.name"
            :label="t('league.name')"
            @change="rename"
          />
          <div class="row q-col-gutter-sm">
            <DateInput
              class="col-6"
              :model-value="league.from"
              :label="t('league.season.from')"
              @update:model-value="from => update({ from })"
            />
            <DateInput
              class="col-6"
              :model-value="league.to"
              :label="t('league.season.to')"
              @update:model-value="to => update({ to })"
            />
          </div>
          <q-toggle
            :model-value="league.legs === 2"
            :disable="locked"
            :label="t('league.season.secondLeg')"
            @update:model-value="(on: boolean) => update({ legs: on ? 2 : 1 })"
          />
          <BlockedDates
            :model-value="league.blocked"
            :title="t('league.season.blocked')"
            :hint="t('league.season.blockedHint')"
            @update:model-value="blocked => update({ blocked })"
          />
        </q-card-section>
      </q-card>

      <q-card flat bordered>
        <q-card-section>
          <div class="row items-center">
            <h2 class="text-h6 q-my-none col">
              {{ t("league.venues.heading") }}
            </h2>
            <q-btn
              outline
              no-caps
              color="primary"
              icon="add"
              :label="t('league.venues.add')"
              @click="editVenue(null)"
            />
          </div>
          <p class="text-body2 text-grey-8 q-mt-sm q-mb-none">
            {{
              league.venues.length > 0
                ? t("league.venues.hint")
                : t("league.venues.empty")
            }}
          </p>
        </q-card-section>
        <q-list separator>
          <q-item
            v-for="item in league.venues"
            :key="item.id"
            clickable
            @click="editVenue(item)"
          >
            <q-item-section>
              <q-item-label>{{ item.name }}</q-item-label>
              <q-item-label caption>{{ describeVenue(item) }}</q-item-label>
            </q-item-section>
            <q-item-section side><q-icon name="edit" /></q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </div>

    <div class="col-12 col-md-7">
      <q-card flat bordered>
        <q-card-section>
          <div class="row items-center">
            <h2 class="text-h6 q-my-none col">
              {{ t("teams.heading") }}
              <span class="text-grey-7">({{ league.teams.length }})</span>
            </h2>
            <q-btn
              v-if="!locked"
              outline
              no-caps
              color="primary"
              icon="playlist_add"
              :label="t('teams.paste')"
              @click="pasting = true"
            />
          </div>
          <p class="text-body2 text-grey-8 q-mt-sm q-mb-none">
            {{ locked ? t("league.teams.locked") : t("league.teams.hint") }}
          </p>
        </q-card-section>
        <q-list separator>
          <q-item
            v-for="item in league.teams"
            :key="item.id"
            clickable
            @click="editTeam(item)"
          >
            <q-item-section>
              <q-item-label>
                {{ item.name }}
                <span v-if="league.withdrawals[item.id]" class="text-grey-8">
                  ({{ t("league.withdraw.out") }})
                </span>
              </q-item-label>
              <q-item-label caption>
                <span :class="{ 'text-negative': !venueName(item) }">
                  {{ venueName(item) || t("league.teams.noVenue") }}
                </span>
                ·
                <span :class="{ 'text-negative': !item.homeTimes.length }">
                  {{ homeTimes(item) || t("league.teams.noHomeTime") }}
                </span>
                <template v-if="item.blocked.length > 0">
                  · {{ t("league.blocked.count", item.blocked.length) }}
                </template>
              </q-item-label>
            </q-item-section>
            <q-item-section side><q-icon name="edit" /></q-item-section>
          </q-item>
        </q-list>
        <q-card-section v-if="!locked">
          <q-input
            ref="addInput"
            v-model="newName"
            outlined
            maxlength="60"
            :label="t('teams.add')"
            :hint="
              full
                ? t('teams.full', { n: MAX_LEAGUE_TEAMS })
                : t('teams.addHint')
            "
            :disable="full"
            @keydown.enter.prevent="addTyped"
          >
            <template #append>
              <q-btn
                round
                flat
                icon="add"
                color="primary"
                :disable="!newName.trim()"
                :aria-label="t('teams.add')"
                @click="addTyped"
              />
            </template>
          </q-input>
        </q-card-section>
      </q-card>
    </div>

    <VenueDialog v-model="venueOpen" :venue="venue" />
    <TeamDialog
      v-model="teamOpen"
      :team="team"
      @withdraw="item => (leaving = item)"
    />
    <LeagueWithdrawDialog :team="leaving" @close="leaving = null" />
    <PasteNamesDialog
      v-model="pasting"
      :known="league.teams.map(item => item.name)"
      :limit="MAX_LEAGUE_TEAMS"
      @add="addTeams"
    />
  </div>
</template>

<script setup lang="ts">
import { uid, type QInput } from "quasar";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import DateInput from "@/components/DateInput.vue";
import BlockedDates from "@/components/league/BlockedDates.vue";
import LeagueWithdrawDialog from "@/components/league/LeagueWithdrawDialog.vue";
import TeamDialog from "@/components/league/TeamDialog.vue";
import VenueDialog from "@/components/league/VenueDialog.vue";
import PasteNamesDialog from "@/components/PasteNamesDialog.vue";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import {
  MAX_LEAGUE_TEAMS,
  type League,
  type LeagueTeam,
  type Venue
} from "@/domain/league/types";
import { formatTime } from "@/domain/time";
import { useLeagueStore } from "@/stores/league";

const { t } = useI18n();
const store = useLeagueStore();
const { weekdayName } = useLeagueLabels();

const league = computed(() => store.current);
const locked = computed(() => !!league.value?.fixtures);
const full = computed(
  () => (league.value?.teams.length ?? 0) >= MAX_LEAGUE_TEAMS
);

const venueOpen = ref(false);
const venue = ref<Venue | null>(null);
const teamOpen = ref(false);
const team = ref<LeagueTeam | null>(null);
const leaving = ref<LeagueTeam | null>(null);
const pasting = ref(false);
const addInput = ref<QInput>();
const newName = ref("");

const update = (change: Partial<League>) =>
  store.change(draft => Object.assign(draft, change));

function rename(value: string) {
  const name = value.trim();
  if (name) update({ name });
}

function editVenue(item: Venue | null) {
  venue.value = item;
  venueOpen.value = true;
}

function editTeam(item: LeagueTeam) {
  team.value = item;
  teamOpen.value = true;
}

const venueName = (item: LeagueTeam) =>
  league.value?.venues.find(v => v.id === item.venueId)?.name ?? "";
const homeTimes = (item: LeagueTeam) =>
  item.homeTimes
    .map(time => `${weekdayName(time.weekday, true)} ${formatTime(time.start)}`)
    .join(", ");
const describeVenue = (item: Venue) =>
  [
    ...(item.address ? [item.address] : []),
    t("league.venues.fieldCount", item.fields),
    ...(item.blocked.length > 0
      ? [t("league.blocked.count", item.blocked.length)]
      : [])
  ].join(" · ");

function addTeams(names: string[]) {
  store.change(draft => {
    for (const name of names)
      draft.teams.push({
        id: uid(),
        name,
        venueId: null,
        homeTimes: [],
        blocked: []
      });
  });
}

function addTyped() {
  const name = newName.value.trim();
  if (!name) return;
  addTeams([name]);
  newName.value = "";
  addInput.value?.focus();
}
</script>
