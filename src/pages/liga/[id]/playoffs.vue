<template>
  <div v-if="league && rounds.length === 0" class="row q-col-gutter-md">
    <div class="col-12 col-md-6"><PlayoffSettings /></div>
    <div v-if="league.playoffs" class="col-12 col-md-6"><PlayoffStart /></div>
  </div>
  <div v-else-if="league" class="stack">
    <q-banner v-if="winner" rounded class="bg-primary text-white text-h6">
      <template #avatar><q-icon name="emoji_events" /></template>
      {{ t("league.playoffs.champion", { team: teamName(winner) }) }}
    </q-banner>
    <q-banner v-if="changed" rounded class="bg-amber-2">
      {{ t("league.playoffs.changed") }}
    </q-banner>
    <q-banner v-if="problems.length > 0" rounded class="bg-amber-2">
      {{ t("league.schedule.problems", problems.length) }}
      <ul class="q-my-xs q-pl-lg">
        <li v-for="line in problems" :key="line">{{ line }}</li>
      </ul>
    </q-banner>

    <section v-for="(duels, r) in rounds" :key="r" class="stack">
      <h2 class="text-h6 q-my-none">
        {{ playoffRoundName(rounds.length - 1 - r) }}
        <span class="text-body2 text-grey-8">
          {{ t(`league.playoffs.formats.${duels[0]!.format}`) }}
        </span>
      </h2>
      <div class="row q-col-gutter-md">
        <div
          v-for="duel in duels"
          :key="duel.id"
          class="col-12"
          :class="{ 'col-md-6': duels.length > 1 }"
        >
          <DuelCard :duel="duel" @decide="deciding = duel">
            <template #default="{ fixture }">
              <FixtureRow
                :fixture="fixture"
                :flagged="flagged.has(fixture.id)"
                @select="selected = fixture"
              >
                <div class="row items-center no-wrap q-gutter-sm">
                  <q-btn
                    flat
                    round
                    dense
                    icon="edit_calendar"
                    :aria-label="
                      t('league.appointment.change', { n: fixture.number })
                    "
                    @click.stop="moving = fixture"
                  />
                  <span class="text-primary">
                    {{ t("league.playoffs.enter") }}
                  </span>
                </div>
              </FixtureRow>
            </template>
          </DuelCard>
        </div>
      </div>
    </section>
    <div>
      <q-btn
        flat
        no-caps
        color="negative"
        icon="delete"
        :label="t('league.playoffs.reset')"
        @click="reset"
      />
    </div>

    <LeagueResultDialog :fixture="selected" @close="selected = null" />
    <AppointmentDialog :fixture="moving" @close="moving = null" />
    <DeciderDialog :duel="deciding" @close="deciding = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import AppointmentDialog from "@/components/league/AppointmentDialog.vue";
import DeciderDialog from "@/components/league/DeciderDialog.vue";
import DuelCard from "@/components/league/DuelCard.vue";
import FixtureRow from "@/components/league/FixtureRow.vue";
import LeagueResultDialog from "@/components/league/LeagueResultDialog.vue";
import PlayoffSettings from "@/components/league/PlayoffSettings.vue";
import PlayoffStart from "@/components/league/PlayoffStart.vue";
import { useConfirm } from "@/composables/useConfirm";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { leagueProblems } from "@/domain/league/check";
import { resetPlayoffs, seedsChanged } from "@/domain/league/playoff-plan";
import { champion, playoffRounds, type Duel } from "@/domain/league/playoffs";
import type { Fixture } from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

const { t } = useI18n();
const store = useLeagueStore();
const confirm = useConfirm();
const { teamName, playoffRoundName, problemLine } = useLeagueLabels();

const league = computed(() => store.current);
const rounds = computed(() =>
  league.value ? playoffRounds(league.value) : []
);
const winner = computed(() => league.value && champion(league.value));
const changed = computed(() => !!league.value && seedsChanged(league.value));

const selected = ref<Fixture | null>(null);
const moving = ref<Fixture | null>(null);
const deciding = ref<Duel | null>(null);

const games = computed(
  () => new Set(rounds.value.flat().flatMap(duel => duel.games.map(g => g.id)))
);
const found = computed(() =>
  league.value
    ? leagueProblems(league.value).filter(p => games.value.has(p.fixtureId))
    : []
);
const flagged = computed(() => new Set(found.value.map(p => p.fixtureId)));
const problems = computed(() => found.value.map(problemLine));

async function reset() {
  const sure = await confirm(
    t("league.playoffs.resetTitle"),
    t("league.playoffs.resetText"),
    t("league.playoffs.reset")
  );
  if (sure) store.change(resetPlayoffs);
}
</script>
