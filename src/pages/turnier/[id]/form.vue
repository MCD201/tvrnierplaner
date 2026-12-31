<template>
  <div v-if="tournament" class="row q-col-gutter-md">
    <div class="col-12 col-md-8 stack">
      <DrawPanel
        v-if="tournament.draw"
        :draw="tournament.draw"
        @again="drawLots"
        @discard="discard"
      />

      <q-banner v-if="locked" rounded class="bg-blue-1">
        {{ t("format.locked") }}
      </q-banner>

      <q-card flat bordered>
        <q-card-section>
          <h2 class="text-h6 q-my-none">{{ t("format.heading") }}</h2>
        </q-card-section>
        <q-card-section class="q-pt-none stack">
          <q-option-group
            inline
            :model-value="format!.kind"
            :options="formatKinds"
            :disable="locked"
            @update:model-value="kind => updateFormat({ kind })"
          />
          <div
            v-if="format!.kind === 'groupsKnockout'"
            class="row q-col-gutter-sm"
          >
            <NumberInput
              class="col-12 col-sm-6"
              :model-value="format!.groupCount"
              :min="2"
              :max="26"
              :disable="locked"
              :label="t('format.groupCount')"
              @update:model-value="groupCount => updateFormat({ groupCount })"
            />
            <NumberInput
              class="col-12 col-sm-6"
              :model-value="format!.qualifiers"
              :min="1"
              :max="16"
              :disable="locked"
              :label="t('format.qualifiers')"
              @update:model-value="qualifiers => updateFormat({ qualifiers })"
            />
            <NumberInput
              class="col-12 col-sm-6"
              :model-value="format!.wildcards"
              :min="0"
              :max="25"
              :disable="locked"
              :label="
                t('format.wildcards', {
                  ranks: rankName(format!.qualifiers + 1, true)
                })
              "
              @update:model-value="wildcards => updateFormat({ wildcards })"
            />
          </div>
          <template v-if="format!.kind === 'swiss'">
            <p class="text-body2 text-grey-8 q-mb-none">
              {{ t("format.swissHint") }}
            </p>
            <NumberInput
              class="rounds"
              :model-value="format!.rounds"
              :min="2"
              :max="roundLimit"
              :disable="locked"
              :label="t('format.rounds')"
              @update:model-value="rounds => updateFormat({ rounds })"
            />
          </template>
          <q-toggle
            v-if="hasGroups && format!.kind !== 'swiss'"
            :model-value="format!.legs === 2"
            :disable="locked"
            :label="t('format.legs')"
            @update:model-value="on => updateFormat({ legs: on ? 2 : 1 })"
          />
          <div v-if="hasKnockout">
            <div class="text-subtitle2">{{ t("format.placement") }}</div>
            <q-option-group
              inline
              :model-value="format!.placement"
              :options="placements"
              :disable="locked"
              @update:model-value="placement => updateFormat({ placement })"
            />
            <div
              v-if="format!.placement === 'consolation'"
              class="text-caption text-grey-8"
            >
              {{ t("format.consolationHint") }}
            </div>
          </div>
        </q-card-section>
      </q-card>

      <q-card flat bordered>
        <q-card-section>
          <h2 class="text-h6 q-my-none">{{ t("format.modeHeading") }}</h2>
          <p class="text-body2 text-grey-8 q-mt-sm q-mb-none">
            {{ t("format.minutes") }}: {{ t("format.minutesHint") }}
          </p>
        </q-card-section>
        <q-card-section class="q-pt-none stack">
          <div v-if="!locked">
            <SportSelect
              class="sport"
              :model-value="tournament.sport"
              @update:model-value="
                sport => store.change(draft => applySport(draft, sport))
              "
            />
            <div class="text-caption text-grey-8 q-mt-xs">
              {{ t("sports.hint") }}
            </div>
          </div>
          <div v-if="hasGroups">
            <div class="text-subtitle2 q-mb-xs">
              {{ hasKnockout ? t("format.groupMode") : t("format.onlyMode") }}
            </div>
            <PlayModeEditor
              :sport="tournament.sport"
              :model-value="tournament.groupMode"
              :disable="locked"
              @update:model-value="
                mode => store.change(draft => (draft.groupMode = mode))
              "
            />
          </div>
          <div v-if="hasKnockout">
            <div class="text-subtitle2 q-mb-xs">
              {{ t("format.knockoutMode") }}
            </div>
            <PlayModeEditor
              :sport="tournament.sport"
              knockout
              :model-value="tournament.knockoutMode"
              :disable="locked"
              @update:model-value="
                mode => store.change(draft => (draft.knockoutMode = mode))
              "
            />
          </div>
          <template v-if="hasKnockout">
            <div v-for="stage in customStages" :key="stage">
              <div class="row items-center">
                <div class="text-subtitle2 col">
                  {{ t(`match.stages.${stage}`) }}
                </div>
                <q-btn
                  v-if="!locked"
                  flat
                  round
                  dense
                  icon="close"
                  :aria-label="
                    t('format.removeStage', {
                      stage: t(`match.stages.${stage}`)
                    })
                  "
                  @click="setStage(stage, null)"
                />
              </div>
              <PlayModeEditor
                :sport="tournament.sport"
                knockout
                :model-value="tournament.stageModes[stage]!"
                :disable="locked"
                @update:model-value="mode => setStage(stage, mode)"
              />
            </div>
            <q-btn-dropdown
              v-if="!locked && freeStages.length > 0"
              v-model="stageMenu"
              class="self-start"
              flat
              no-caps
              color="primary"
              icon="add"
              :label="t('format.addStage')"
            >
              <q-list>
                <q-item
                  v-for="stage in freeStages"
                  :key="stage"
                  clickable
                  @click="addStage(stage)"
                >
                  <q-item-section>
                    {{ t(`match.stages.${stage}`) }}
                  </q-item-section>
                </q-item>
              </q-list>
            </q-btn-dropdown>
          </template>
        </q-card-section>
      </q-card>

      <q-card v-if="hasGroups" flat bordered>
        <q-expansion-item
          :label="t('format.rulesHeading')"
          header-class="text-h6"
        >
          <q-card-section class="q-pt-none">
            <TableRulesEditor
              :model-value="tournament.tableRules"
              :mode="tournament.groupMode"
              @update:model-value="updateRules"
            />
          </q-card-section>
        </q-expansion-item>
      </q-card>
    </div>

    <div class="col-12 col-md-4">
      <FormatSummary :tournament="tournament" class="summary">
        <template #default="{ ready }">
          <q-btn
            v-if="!locked"
            unelevated
            no-caps
            size="lg"
            class="full-width"
            color="primary"
            icon="casino"
            :disable="!ready"
            :label="t('draw.start')"
            @click="drawLots"
          />
          <q-btn
            v-else
            unelevated
            no-caps
            size="lg"
            class="full-width"
            color="primary"
            icon-right="arrow_forward"
            :to="`/turnier/${tournament.id}/zeitplan`"
            :label="t('draw.toPlan')"
          />
        </template>
      </FormatSummary>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import DrawPanel from "@/components/DrawPanel.vue";
import FormatSummary from "@/components/FormatSummary.vue";
import NumberInput from "@/components/NumberInput.vue";
import PlayModeEditor from "@/components/PlayModeEditor.vue";
import SportSelect from "@/components/SportSelect.vue";
import TableRulesEditor from "@/components/TableRulesEditor.vue";
import { useConfirm } from "@/composables/useConfirm";
import { useGuardedChange } from "@/composables/useGuardedChange";
import { useLabels } from "@/composables/useLabels";
import { nextPowerOfTwo } from "@/domain/bracket";
import { createDraw, maxSwissRounds } from "@/domain/draw";
import {
  hasGroupPhase,
  hasKnockoutPhase,
  KO_STAGES,
  type Format,
  type KoStage,
  type PlayMode,
  type TableRules
} from "@/domain/types";
import { applyFormat, applySport, defaultMode } from "@/domain/sports";
import { useTournamentStore } from "@/stores/tournament";

const { t } = useI18n();
const store = useTournamentStore();
const confirm = useConfirm();
const guardedChange = useGuardedChange();
const { rankName } = useLabels();
const stageMenu = ref(false);

const tournament = computed(() => store.current);
const format = computed(() => tournament.value?.format);
const locked = computed(() => !!tournament.value?.draw);
const hasGroups = computed(() => !!format.value && hasGroupPhase(format.value));
const hasKnockout = computed(
  () => !!format.value && hasKnockoutPhase(format.value)
);

const formatKinds = (
  ["groupsKnockout", "roundRobin", "knockout", "swiss"] as const
).map(value => ({ value, label: t(`format.kinds.${value}`) }));
const placements = computed(() =>
  (["all", "consolation", "third", "none"] as const)
    .filter(
      value => value !== "consolation" || format.value?.kind === "knockout"
    )
    .map(value => ({ value, label: t(`format.placements.${value}`) }))
);
const roundLimit = computed(() =>
  Math.max(2, maxSwissRounds(tournament.value?.teams.length ?? 0))
);

/** Runden, die es bei der gewählten Form in der Hauptrunde gibt */
const stages = computed((): KoStage[] => {
  if (!tournament.value || !format.value) return [];
  const { kind, groupCount, qualifiers, wildcards, placement } = format.value;
  const size = nextPowerOfTwo(
    kind === "knockout"
      ? tournament.value.teams.length
      : groupCount * qualifiers + wildcards
  );
  const sizes: Record<KoStage, number> = {
    r32: 32,
    r16: 16,
    qf: 8,
    sf: 4,
    third: placement === "none" ? Infinity : 4,
    final: 2
  };
  return KO_STAGES.filter(stage => size >= sizes[stage]);
});
const customStages = computed(() =>
  stages.value.filter(stage => tournament.value?.stageModes[stage])
);
const freeStages = computed(() =>
  stages.value
    .filter(stage => !tournament.value?.stageModes[stage])
    .toReversed()
);

const updateFormat = (change: Partial<Format>) =>
  store.change(draft => applyFormat(draft, change));

const setStage = (stage: KoStage, mode: PlayMode | null) =>
  store.change(draft => {
    if (mode) draft.stageModes[stage] = mode;
    else delete draft.stageModes[stage];
  });

/** Der Eintrag verschwindet beim Auswählen, v-close-popup greift dann nicht */
function addStage(stage: KoStage) {
  stageMenu.value = false;
  setStage(stage, defaultMode(tournament.value!.sport, "bestOf"));
}

const updateRules = (rules: TableRules) =>
  guardedChange(draft => (draft.tableRules = rules));

async function drawLots() {
  if (
    tournament.value?.plan?.edited &&
    !(await confirm(
      t("draw.planLostTitle"),
      t("draw.planLostText"),
      t("draw.again")
    ))
  )
    return;
  store.change(draft => {
    draft.draw = createDraw(draft.teams, draft.format, Math.random);
    draft.plan = null;
    draft.results = {};
    draft.matchModes = {};
    draft.withdrawals = {};
    draft.pairings = {};
    draft.lots = {};
  });
}

async function discard() {
  const count = Object.keys(tournament.value?.results ?? {}).length;
  if (
    count > 0 &&
    !(await confirm(
      t("draw.discardTitle"),
      t("draw.discardText", count),
      t("draw.discard")
    ))
  )
    return;
  store.change(draft => {
    draft.draw = null;
    draft.plan = null;
    draft.results = {};
    draft.matchModes = {};
    draft.withdrawals = {};
    draft.pairings = {};
    draft.lots = {};
  });
}
</script>

<style scoped>
.rounds,
.sport {
  max-width: 320px;
}
@media (min-width: 1024px) {
  .summary {
    position: sticky;
    top: 116px;
  }
}
</style>
