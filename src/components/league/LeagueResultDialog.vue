<template>
  <!-- Ohne no-refocus öffnet das Loslassen der Entertaste das Spiel gleich wieder -->
  <q-dialog
    no-refocus
    :model-value="fixture !== null"
    transition-duration="120"
    @update:model-value="emit('close')"
  >
    <q-card
      v-if="fixture && store.current"
      style="width: 680px; max-width: 95vw"
    >
      <ScoreForm
        :title="`${t('match.number', { n: fixture.number })} · ${roundName(fixture)}`"
        :names="[teamName(fixture.home), teamName(fixture.away)]"
        :mode="store.current.mode"
        :must-decide="mustDecide(store.current, fixture)"
        :stored="store.current.results[fixture.id]?.sets ?? []"
        @save="save"
        @remove="remove"
      />
      <q-separator />
      <q-card-section class="row items-center q-gutter-sm">
        <template v-if="status?.kind === 'forfeit'">
          <span>
            {{
              t("league.forfeit.awarded", {
                team: teamName(status.winner),
                score: scoreOf(fixture)
              })
            }}
          </span>
          <q-btn
            v-if="!status.byWithdrawal"
            flat
            no-caps
            color="negative"
            :label="t('league.forfeit.undo')"
            @click="award(null)"
          />
        </template>
        <template v-else>
          <span class="text-grey-8">{{ t("league.forfeit.heading") }}</span>
          <q-btn
            v-for="[absent, winner] in sides"
            :key="absent"
            outline
            no-caps
            dense
            padding="4px 12px"
            color="primary"
            :label="teamName(absent)"
            @click="award(winner)"
          />
        </template>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import ScoreForm from "@/components/ScoreForm.vue";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { statusOf } from "@/domain/league/status";
import type { Fixture } from "@/domain/league/types";
import { mustDecide } from "@/domain/league/playoffs";
import type { SetScore } from "@/domain/types";
import { useLeagueStore } from "@/stores/league";

const { fixture } = defineProps<{ fixture: Fixture | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useLeagueStore();
const { teamName, scoreOf, roundName } = useLeagueLabels();

const status = computed(
  () => store.current && fixture && statusOf(store.current, fixture)
);
/** Wer nicht antritt, und wer dadurch gewinnt */
const sides = computed(() =>
  fixture
    ? [
        [fixture.home, fixture.away] as const,
        [fixture.away, fixture.home] as const
      ]
    : []
);

/** Wertet das Spiel kampflos oder hebt die Wertung wieder auf */
function award(winner: string | null) {
  const { id } = fixture!;
  store.change(league => {
    delete league.results[id];
    delete league.forfeits[id];
    if (winner) league.forfeits[id] = winner;
  });
  emit("close");
}

function save(sets: SetScore[]) {
  const { id, home, away } = fixture!;
  store.change(league => {
    delete league.forfeits[id];
    league.results[id] = {
      sets: sets.map(([a, b]) => [a, b]),
      teamIds: [home, away],
      enteredAt: league.results[id]?.enteredAt ?? new Date().toISOString()
    };
  });
  emit("close");
}

function remove() {
  const { id } = fixture!;
  store.change(league => {
    delete league.results[id];
  });
  emit("close");
}
</script>
