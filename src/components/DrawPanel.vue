<template>
  <q-card flat bordered>
    <q-card-section>
      <div class="row items-center q-gutter-sm">
        <h2 class="text-h6 q-my-none col">{{ t("draw.heading") }}</h2>
        <q-btn
          v-if="!store.hasResults"
          outline
          no-caps
          color="primary"
          icon="casino"
          :label="t('draw.again')"
          @click="emit('again')"
        />
        <q-btn
          flat
          no-caps
          color="negative"
          icon="delete"
          :label="t('draw.discard')"
          @click="emit('discard')"
        />
      </div>
      <p class="text-body2 text-grey-8 q-mt-sm q-mb-none">
        {{ store.hasResults ? t("draw.swapLocked") : t("draw.swapHint") }}
        <template v-if="store.current?.format.kind === 'swiss'">
          {{ t("swiss.later") }}
        </template>
      </p>
    </q-card-section>
    <q-card-section class="q-pt-none">
      <div class="draw-grid">
        <div v-for="box in boxes" :key="box.title">
          <div class="text-subtitle2 q-mb-xs">{{ box.title }}</div>
          <q-list bordered separator dense class="rounded-borders">
            <q-item
              v-for="(teamId, i) in box.teamIds"
              :key="teamId ?? i"
              :clickable="!!teamId && !store.hasResults"
              :active="teamId !== null && teamId === selected"
              active-class="bg-primary text-white"
              @click="teamId && select(teamId)"
            >
              <q-item-section :class="{ 'text-grey-7': !teamId }">
                {{ teamId ? teamName(teamId) : t("draw.bye") }}
              </q-item-section>
              <q-item-section v-if="seedOf(teamId)" side class="numbers">
                {{ seedOf(teamId) }}
              </q-item-section>
            </q-item>
          </q-list>
        </div>
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useLabels } from "@/composables/useLabels";
import { swapTeams } from "@/domain/draw";
import { swapPlanTeams } from "@/domain/plan";
import type { Draw } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

/** Zeigt Gruppen oder Erstrundenpaarungen, Teams lassen sich tauschen */
const { draw } = defineProps<{ draw: Draw }>();
const emit = defineEmits<{ again: []; discard: [] }>();
const { t } = useI18n();
const store = useTournamentStore();
const { teamName } = useLabels();
const selected = ref<string | null>(null);

interface Box {
  title: string;
  teamIds: (string | null)[];
}

const boxes = computed((): Box[] => {
  const isSwiss = store.current?.format.kind === "swiss";
  if (draw.groups.length > 0 && !isSwiss)
    return draw.groups.map(group => ({
      title:
        draw.groups.length === 1
          ? t("teams.heading")
          : t("match.group", { group: group.id }),
      teamIds: group.teamIds
    }));

  if (isSwiss) {
    const first = draw.matches.filter(m => m.round === 1);
    const byes = store.view?.byes.get(1) ?? [];
    return [
      ...first.map(match => ({
        title: t("match.number", { n: match.number }),
        teamIds: match.slots.map(s => (s.kind === "team" ? s.teamId : null))
      })),
      ...byes.map(teamId => ({ title: t("draw.bye"), teamIds: [teamId] }))
    ];
  }

  // Reines K.-o.: Paarungen, danach die Teams mit Freilos
  const pairs = draw.matches.flatMap((match): Box[] => {
    const [a, b] = match.slots;
    return a.kind === "team" && b.kind === "team"
      ? [
          {
            title: t("match.number", { n: match.number }),
            teamIds: [a.teamId, b.teamId]
          }
        ]
      : [];
  });
  const paired = new Set(
    draw.matches
      .filter(m => m.phase === "knockout" && m.round === 1)
      .flatMap(m => m.slots.map(s => (s.kind === "team" ? s.teamId : "")))
  );
  const byes = draw.matches
    .flatMap(m => m.slots)
    .flatMap(s => (s.kind === "team" && !paired.has(s.teamId) ? s.teamId : []));
  return [
    ...pairs.filter(box => box.teamIds.every(id => paired.has(id!))),
    ...byes.map(teamId => ({ title: t("draw.bye"), teamIds: [teamId] }))
  ];
});

const seedOf = (teamId: string | null) =>
  store.current?.teams.find(team => team.id === teamId)?.seed;

function select(teamId: string) {
  const first = selected.value;
  if (store.hasResults) return;
  if (!first || first === teamId) {
    selected.value = first ? null : teamId;
    return;
  }
  store.change(draft => {
    draft.draw = swapTeams(draft.draw!, first, teamId);
    draft.pairings = {};
    if (draft.plan) draft.plan = swapPlanTeams(draft.plan, first, teamId);
  });
  selected.value = null;
}
</script>

<style scoped>
.draw-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 16px;
}
</style>
