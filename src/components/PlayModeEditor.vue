<template>
  <div>
    <q-btn-toggle
      v-if="kinds.length > 1"
      :model-value="modelValue.kind"
      :options="kinds"
      :disable="disable"
      no-caps
      unelevated
      spread
      class="mode-toggle"
      toggle-color="primary"
      color="white"
      text-color="primary"
      @update:model-value="kind => emit('update:modelValue', modeOf(kind))"
    />
    <div class="row q-col-gutter-sm q-mt-xs">
      <NumberInput
        v-if="!isTeamMatch"
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.sets"
        :min="1"
        :max="5"
        :disable="disable"
        :label="
          modelValue.kind === 'bestOf'
            ? t('format.setsToWin')
            : isGoals
              ? t('format.periods')
              : t('format.sets')
        "
        @update:model-value="sets => update({ sets })"
      />
      <NumberInput
        v-if="(modelValue.kind === 'timed' || isGoals) && !isTeamMatch"
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.setMinutes"
        :min="1"
        :max="120"
        :label="isGoals ? t('format.periodMinutes') : t('format.setMinutes')"
        @update:model-value="setMinutes => update({ setMinutes })"
      />
      <NumberInput
        v-if="modelValue.kind !== 'timed' && !isGoals"
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.setTarget"
        :min="5"
        :max="50"
        :disable="disable"
        :label="t('format.setTarget')"
        @update:model-value="setTarget => update({ setTarget })"
      />
      <NumberInput
        v-if="hasDecider"
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.deciderTarget"
        :min="5"
        :max="50"
        :disable="disable"
        :label="t('format.deciderTarget')"
        @update:model-value="deciderTarget => update({ deciderTarget })"
      />
      <NumberInput
        class="col-6 col-sm-3"
        dense
        :model-value="modelValue.minutes"
        :min="5"
        :max="240"
        :label="league ? t('league.rules.minutes') : t('format.minutes')"
        @update:model-value="minutes => update({ minutes })"
      />
    </div>
    <q-toggle
      v-if="isGoals && !knockout"
      :model-value="modelValue.draws"
      :disable="disable"
      :label="t('format.draws')"
      @update:model-value="(draws: boolean) => update({ draws })"
    />
    <NumberInput
      v-if="isGoals && !knockout"
      class="walkover q-mt-xs"
      dense
      :model-value="modelValue.setTarget"
      :min="1"
      :max="50"
      :disable="disable"
      :label="t('format.walkoverGoals')"
      @update:model-value="setTarget => update({ setTarget })"
    />
    <div v-if="setsTooLong" class="text-caption text-negative q-mt-xs">
      {{
        t(tooLongText, {
          sets: modelValue.sets,
          setMinutes: modelValue.setMinutes,
          minutes: modelValue.minutes
        })
      }}
    </div>
    <div
      v-if="knockout && modelValue.kind !== 'bestOf'"
      class="text-caption text-grey-8 q-mt-xs"
    >
      {{ t(`format.tieKnockout.${modelValue.kind}`) }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import NumberInput from "@/components/NumberInput.vue";
import { leagueMode, leagueModeKinds } from "@/domain/league/presets";
import type { PlayMode, PlayModeKind, Sport } from "@/domain/types";
import { defaultMode, modeKinds } from "@/domain/sports";

const { modelValue, sport, knockout, league } = defineProps<{
  sport: Sport;
  modelValue: PlayMode;
  /** In der K.-o.-Runde muss es einen Sieger geben */
  knockout?: boolean;
  /** Takt und Satzdauer bleiben auch dann änderbar */
  disable?: boolean;
  /** Ganze Ligaspiele statt kurzer Turnierspiele */
  league?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [mode: PlayMode] }>();
const { t } = useI18n();

const kinds = computed(() =>
  (league ? leagueModeKinds(sport) : modeKinds(sport)).map(value => ({
    value,
    label: t(
      league && value === "goals"
        ? "league.rules.teamMatch"
        : `format.modes.${value}`
    )
  }))
);
const modeOf = (kind: PlayModeKind) =>
  league ? leagueMode(sport, kind) : defaultMode(sport, kind);
const isGoals = computed(() => modelValue.kind === "goals");
/** Mannschaftskampf mit mehreren Einzeln, hat keine Spielabschnitte */
const isTeamMatch = computed(
  () => league && isGoals.value && kinds.value.length > 1
);

const hasDecider = computed(() =>
  modelValue.kind === "bestOf"
    ? modelValue.sets > 1
    : modelValue.kind === "fixed" && knockout
);

const setsTooLong = computed(
  () =>
    (modelValue.kind === "timed" || isGoals.value) &&
    modelValue.sets * modelValue.setMinutes > modelValue.minutes
);

const tooLongText = computed(() => {
  if (league) return "league.rules.tooLong";
  return isGoals.value ? "format.periodsTooLong" : "format.setsTooLong";
});

const update = (change: Partial<PlayMode>) =>
  emit("update:modelValue", { ...modelValue, ...change });
</script>

<style scoped>
.walkover {
  max-width: 220px;
}
.mode-toggle {
  border: 1px solid var(--q-primary);
}
</style>
