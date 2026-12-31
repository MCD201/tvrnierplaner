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
    <q-dialog v-model="pasting">
      <q-card style="width: 480px">
        <q-card-section class="text-h6">{{
          t("teams.pasteTitle")
        }}</q-card-section>
        <q-card-section class="q-pt-none">
          <q-input
            v-model="pasted"
            type="textarea"
            autofocus
            outlined
            input-style="min-height: 240px"
            :label="t('teams.heading')"
            :hint="t('teams.pasteHint')"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
          <q-btn
            unelevated
            no-caps
            color="primary"
            :disable="pastedNames.length === 0"
            :label="t('teams.pasteAction', pastedNames.length)"
            @click="addPasted"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { uid, type QInput } from "quasar";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import NumberInput from "@/components/NumberInput.vue";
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
const pasted = ref("");

const normalize = (name: string) => name.trim().toLocaleLowerCase("de");

const pastedNames = computed(() => {
  const known = new Set(teams.value.map(team => normalize(team.name)));
  const names: string[] = [];
  for (const line of pasted.value.split("\n")) {
    const name = line.trim().slice(0, 60);
    if (!name || known.has(normalize(name))) continue;
    known.add(normalize(name));
    names.push(name);
  }
  return names.slice(0, MAX_TEAMS - teams.value.length);
});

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

function addPasted() {
  addTeams(pastedNames.value);
  pasted.value = "";
  pasting.value = false;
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
