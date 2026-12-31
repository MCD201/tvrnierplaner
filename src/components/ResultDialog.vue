<template>
  <q-dialog
    :model-value="matchId !== null"
    transition-duration="120"
    @update:model-value="emit('close')"
    @before-show="reset"
  >
    <q-card v-if="item && mode" style="width: 520px">
      <q-form @submit="save">
        <q-card-section>
          <div class="text-caption text-grey-8">
            {{ t("match.number", { n: item.match.number }) }} ·
            {{ matchTitle(item.match) }}
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-banner
            v-if="item.conflict"
            dense
            rounded
            class="bg-amber-2 q-mb-md"
          >
            {{
              t("result.conflict", {
                a: expectedName(0),
                b: expectedName(1)
              })
            }}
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
                {{ sideName(item, side) }}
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
                    team: sideName(item, side)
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
            v-if="stored"
            flat
            no-caps
            color="negative"
            tabindex="22"
            :label="t('result.remove')"
            @click="remove"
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
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import { useGuardedChange } from "@/composables/useGuardedChange";
import { useLabels } from "@/composables/useLabels";
import { useSport } from "@/composables/useSport";
import {
  checkResult,
  maxSets,
  regularSets,
  tally,
  winnerSide,
  type ResultCheck
} from "@/domain/result";
import type { SetScore } from "@/domain/types";
import { matchMode, mustDecide as needsWinner } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

const { matchId } = defineProps<{ matchId: string | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const store = useTournamentStore();
const guardedChange = useGuardedChange();
const { sideName, matchTitle, teamName } = useLabels();
const { unitName } = useSport();

/** Eingaben bleiben Text, damit ein leeres Feld etwas anderes ist als 0 */
const scores = ref<[string, string][]>([]);

const item = computed(() =>
  store.view?.matches.find(m => m.match.id === matchId)
);
const stored = computed(() =>
  matchId ? store.current?.results[matchId] : undefined
);
const mode = computed(() =>
  store.current && item.value
    ? matchMode(store.current, item.value.match)
    : null
);
const mustDecide = computed(
  () =>
    !!item.value && !!mode.value && needsWinner(item.value.match, mode.value)
);

function reset() {
  const count = mode.value ? maxSets(mode.value, mustDecide.value) : 0;
  scores.value = Array.from({ length: count }, (_, i) => {
    const set = stored.value?.sets[i];
    return set ? [String(set[0]), String(set[1])] : ["", ""];
  });
}
watch(() => matchId, reset, { immediate: true });

const parse = ([a, b]: [string, string]): SetScore | null => {
  if (!/^\d+$/.test(a.trim()) || !/^\d+$/.test(b.trim())) return null;
  return [Number(a), Number(b)];
};
const parsed = computed(() => scores.value.map(parse));

/** Weitere Sätze erscheinen erst, wenn sie nach Spielstand nötig sind */
const visible = computed(() => {
  const m = mode.value;
  if (!m) return 0;
  if (m.kind !== "bestOf") {
    const count = regularSets(m);
    const regular = parsed.value.slice(0, count);
    const tied =
      regular.every(set => set !== null) && winnerSide(regular) === null;
    return count + (mustDecide.value && tied ? 1 : 0);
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
  if (!mode.value || !filled.value) {
    const waitsForDecider =
      !!mode.value &&
      mode.value.kind !== "bestOf" &&
      visible.value > regularSets(mode.value);
    return {
      errors: [waitsForDecider ? "needsDecider" : "incomplete"],
      hints: []
    };
  }
  return checkResult(entered.value as SetScore[], mode.value, mustDecide.value);
});

const message = computed(() => {
  const [error] = check.value.errors;
  if (error === "incomplete" && mode.value?.kind === "goals")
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
  const m = mode.value;
  if (m && m.kind !== "bestOf" && i === regularSets(m))
    return t("result.decider");
  return m?.kind === "goals" ? unitName.value : t("result.set", { n: i + 1 });
}

const expectedName = (side: 0 | 1) => {
  const teamId = item.value?.expected[side];
  return teamId ? teamName(teamId) : t("result.unknown");
};

async function save() {
  const [a, b] = item.value?.teamIds ?? [null, null];
  if (!matchId || !a || !b || check.value.errors.length > 0) return;
  const sets = entered.value as SetScore[];
  const saved = await guardedChange(draft => {
    draft.results[matchId] = {
      sets: sets.map(([x, y]) => [x, y]),
      teamIds: [a, b],
      enteredAt: draft.results[matchId]?.enteredAt ?? new Date().toISOString()
    };
  });
  if (saved) emit("close");
}

async function remove() {
  if (!matchId) return;
  const removed = await guardedChange(draft => {
    delete draft.results[matchId];
  });
  if (removed) emit("close");
}
</script>

<style scoped>
.score-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(var(--sets), 84px);
  gap: 8px 12px;
}
</style>
