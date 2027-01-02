<template>
  <div v-if="tournament" class="row q-col-gutter-md">
    <div class="col-12 col-md-4">
      <q-card flat bordered>
        <q-card-section class="stack">
          <h2 class="text-h6 q-my-none">{{ t("tournament.general") }}</h2>
          <q-input
            outlined
            maxlength="80"
            :model-value="tournament.name"
            :label="t('tournament.name')"
            @change="renameTournament"
          />
          <NumberInput
            :model-value="tournament.courts"
            :min="1"
            :max="30"
            :label="t('tournament.courts')"
            @update:model-value="
              courts => store.change(draft => (draft.courts = courts))
            "
          />
        </q-card-section>
      </q-card>
    </div>

    <div class="col-12 col-md-8">
      <q-card flat bordered>
        <q-card-section>
          <div class="row items-center">
            <h2 class="text-h6 q-my-none col">
              {{ t("teams.heading") }}
              <span class="text-grey-7">({{ tournament.teams.length }})</span>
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
            {{ locked ? t("teams.locked") : t("teams.seedHint") }}
          </p>
          <q-banner
            v-for="issue in issues"
            :key="issue"
            dense
            rounded
            class="bg-red-1 text-negative q-mt-sm"
          >
            {{ t(`teams.issues.${issue}`) }}
          </q-banner>
        </q-card-section>

        <q-list separator>
          <q-item v-for="team in tournament.teams" :key="team.id">
            <q-item-section>
              <q-input
                dense
                outlined
                maxlength="60"
                :model-value="team.name"
                :aria-label="t('teams.name')"
                @change="(name: string) => renameTeam(team.id, name)"
              />
            </q-item-section>
            <q-item-section side style="width: 120px">
              <NumberInput
                dense
                clearable
                :model-value="team.seed"
                :min="1"
                :max="MAX_TEAMS"
                :disable="locked"
                :label="t('teams.seed')"
                @update:model-value="seed => setSeed(team.id, seed)"
              />
            </q-item-section>
            <q-item-section v-if="locked" side>
              <q-btn
                v-if="tournament.withdrawals[team.id]"
                flat
                no-caps
                color="primary"
                :label="t('withdraw.reinstate')"
                @click="takeBack(team.id)"
              />
              <q-btn
                v-else
                flat
                no-caps
                color="negative"
                :label="t('withdraw.action')"
                @click="leaving = team.id"
              />
            </q-item-section>
            <q-item-section v-else side>
              <q-btn
                flat
                round
                icon="close"
                :aria-label="t('teams.remove', { name: team.name })"
                @click="removeTeam(team.id)"
              />
            </q-item-section>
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
              full ? t('teams.full', { n: MAX_TEAMS }) : t('teams.addHint')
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

    <WithdrawDialog :team-id="leaving" @close="leaving = null" />
    <PasteNamesDialog
      v-model="pasting"
      :known="teams.map(team => team.name)"
      :limit="MAX_TEAMS"
      @add="addTeams"
    />
  </div>
</template>

<script setup lang="ts">
import { uid, type QInput } from "quasar";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import NumberInput from "@/components/NumberInput.vue";
import PasteNamesDialog from "@/components/PasteNamesDialog.vue";
import WithdrawDialog from "@/components/WithdrawDialog.vue";
import { useGuardedChange } from "@/composables/useGuardedChange";
import { checkTeams, MAX_TEAMS } from "@/domain/draw";
import { reinstate } from "@/domain/live";
import { useTournamentStore } from "@/stores/tournament";

const { t } = useI18n();
const store = useTournamentStore();
const tournament = computed(() => store.current);
const locked = computed(() => !!tournament.value?.draw);
const teams = computed(() => tournament.value?.teams ?? []);
const issues = computed(() => checkTeams(teams.value));
const full = computed(() => teams.value.length >= MAX_TEAMS);

/** Team, dessen Ausfall gerade eingetragen wird */
const leaving = ref<string | null>(null);
const guardedChange = useGuardedChange();
const takeBack = (id: string) => guardedChange(draft => reinstate(draft, id));

const addInput = ref<QInput>();
const newName = ref("");
const pasting = ref(false);

function addTeams(names: string[]) {
  store.change(draft => {
    for (const name of names) draft.teams.push({ id: uid(), name, seed: null });
  });
}

function addTyped() {
  const name = newName.value.trim();
  if (!name) return;
  addTeams([name]);
  newName.value = "";
  addInput.value?.focus();
}

function renameTournament(value: string) {
  const name = value.trim();
  if (name) store.change(draft => (draft.name = name));
}

function renameTeam(id: string, name: string) {
  store.change(draft => {
    draft.teams.find(team => team.id === id)!.name = name.trim();
  });
}

function setSeed(id: string, seed: number | null) {
  store.change(draft => {
    draft.teams.find(team => team.id === id)!.seed = seed;
  });
}

function removeTeam(id: string) {
  store.change(draft => {
    draft.teams = draft.teams.filter(team => team.id !== id);
  });
}
</script>
