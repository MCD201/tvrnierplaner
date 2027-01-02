<template>
  <q-form @submit="save">
    <q-card-section>
      <div class="text-caption text-grey-8">{{ title }}</div>
    </q-card-section>
    <q-card-section class="q-pt-none">
      <q-banner v-if="warning" dense rounded class="bg-amber-2 q-mb-md">
        {{ warning }}
      </q-banner>
      <div class="score-grid" :style="{ '--sets': visible }">
        <div />
        <div
          v-for="i in visible"
          :key="`h${i}`"
          class="text-caption text-center text-grey-8"
        >
          {{ setLabel(i - 1) }}
        </div>
        <template v-for="side in [0, 1] as const" :key="side">
          <div class="text-subtitle1 self-center ellipsis-2-lines">
            {{ names[side] }}
          </div>
          <q-input
            v-for="i in visible"
            :key="`${side}${i}`"
            v-model="scores[i - 1]![side]"
            outlined
            dense
            hide-bottom-space
            maxlength="3"
            inputmode="numeric"
            input-class="text-center text-h6 numbers"
            :tabindex="i * 2 + side"
            :autofocus="i === 1 && side === 0"
            :aria-label="
              t('result.scoreOf', {
                set: setLabel(i - 1),
                team: names[side]
              })
            "
          />
        </template>
      </div>
      <div
        class="q-mt-md"
        style="min-height: 22px"
        role="status"
        :class="messageClass"
      >
        {{ message }}
      </div>
    </q-card-section>
    <q-card-actions>
      <q-btn
        v-if="stored.length > 0"
        flat
        no-caps
        color="negative"
        tabindex="22"
        :label="t('result.remove')"
        @click="emit('remove')"
      />
      <q-space />
      <q-btn
        v-close-popup
        flat
        no-caps
        tabindex="21"
        :label="t('app.cancel')"
      />
      <q-btn
        type="submit"
        unelevated
        no-caps
        color="primary"
        tabindex="20"
        :disable="check.errors.length > 0"
        :label="t('result.save')"
      />
    </q-card-actions>
  </q-form>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useSport } from "@/composables/useSport";
import {
  checkResult,
  maxSets,
  regularSets,
  tally,
  winnerSide,
  type ResultCheck
} from "@/domain/result";
import type { PlayMode, SetScore } from "@/domain/types";

/** Eingabe eines Ergebnisses, steht in einer Karte in einem Dialog */
const {
  mode,
  mustDecide,
  stored,
  warning = ""
} = defineProps<{
  title: string;
  names: [string, string];
  mode: PlayMode;
  /** Ein Gleichstand braucht eine Entscheidung */
  mustDecide: boolean;
  /** Bisheriges Ergebnis, leer wenn es noch keins gibt */
  stored: SetScore[];
  warning?: string;
}>();
const emit = defineEmits<{ save: [sets: SetScore[]]; remove: [] }>();
const { t } = useI18n();
const { unitName } = useSport();

/** Eingaben bleiben Text, damit ein leeres Feld etwas anderes ist als 0 */
const scores = ref<[string, string][]>([]);

function reset() {
  const count = maxSets(mode, mustDecide);
  scores.value = Array.from({ length: count }, (_, i) => {
    const set = stored[i];
    return set ? [String(set[0]), String(set[1])] : ["", ""];
  });
}
reset();

const parse = ([a, b]: [string, string]): SetScore | null => {
  if (!/^\d+$/.test(a.trim()) || !/^\d+$/.test(b.trim())) return null;
  return [Number(a), Number(b)];
};
const parsed = computed(() => scores.value.map(parse));

/** Weitere Sätze erscheinen erst, wenn sie nach Spielstand nötig sind */
const visible = computed(() => {
  const m = mode;
  if (m.kind !== "bestOf") {
    const count = regularSets(m);
    const regular = parsed.value.slice(0, count);
    const tied =
      regular.every(set => set !== null) && winnerSide(regular) === null;
    return count + (mustDecide && tied ? 1 : 0);
  }
  let count = m.sets;
  while (count < parsed.value.length) {
    const played = parsed.value.slice(0, count);
    if (!played.every(set => set !== null)) break;
    if (Math.max(...tally(played).sets) >= m.sets) break;
    count++;
  }
  return count;
});

const entered = computed(() => parsed.value.slice(0, visible.value));
const filled = computed(() => entered.value.every(set => set !== null));
const check = computed((): ResultCheck => {
  if (!filled.value) {
    const waitsForDecider =
      mode.kind !== "bestOf" && visible.value > regularSets(mode);
    return {
      errors: [waitsForDecider ? "needsDecider" : "incomplete"],
      hints: []
    };
  }
  return checkResult(entered.value as SetScore[], mode, mustDecide);
});

const message = computed(() => {
  const [error] = check.value.errors;
  if (error === "incomplete" && mode.kind === "goals")
    return t("result.errors.incompleteGoals");
  if (error) return t(`result.errors.${error}`);
  const [hint] = check.value.hints;
  return hint ? t(`result.hints.${hint}`) : "";
});
const messageClass = computed(() => {
  if (!filled.value) return "text-grey-8";
  return check.value.errors.length > 0 ? "text-negative" : "text-accent";
});

function setLabel(i: number): string {
  if (mode.kind !== "bestOf" && i === regularSets(mode))
    return t("result.decider");
  return mode.kind === "goals" ? unitName.value : t("result.set", { n: i + 1 });
}

function save() {
  if (check.value.errors.length === 0)
    emit("save", entered.value as SetScore[]);
}
</script>

<style scoped>
.score-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(var(--sets), 84px);
  gap: 8px 12px;
}
</style>
