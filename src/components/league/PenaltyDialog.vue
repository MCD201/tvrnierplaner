<template>
  <q-dialog v-model="open" @before-show="reset">
    <q-card v-if="store.current" style="width: 520px">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{ t("league.penalty.heading") }}
        </q-card-section>
        <q-list v-if="store.current.penalties.length > 0" separator>
          <q-item v-for="item in store.current.penalties" :key="item.id">
            <q-item-section>
              <q-item-label>
                {{ teamName(item.teamId) }}:
                {{ t("league.penalty.count", item.points) }}
              </q-item-label>
              <q-item-label caption>{{ item.reason }}</q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-btn
                flat
                round
                dense
                icon="delete"
                :aria-label="
                  t('league.penalty.remove', { team: teamName(item.teamId) })
                "
                @click="remove(item.id)"
              />
            </q-item-section>
          </q-item>
        </q-list>
        <q-card-section class="stack">
          <div class="row q-col-gutter-sm">
            <TeamFilter v-model="teamId" class="col-8" />
            <NumberInput
              v-model="points"
              class="col-4"
              :min="1"
              :max="99"
              :label="t('league.penalty.points')"
            />
          </div>
          <q-input
            v-model="reason"
            outlined
            dense
            maxlength="120"
            :label="t('league.penalty.reason')"
            :hint="t('league.penalty.reasonHint')"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('app.close')" />
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            :disable="!teamId || !reason.trim()"
            :label="t('league.penalty.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { uid } from "quasar";
import { ref } from "vue";
import { useI18n } from "vue-i18n";

import TeamFilter from "@/components/league/TeamFilter.vue";
import NumberInput from "@/components/NumberInput.vue";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import { useLeagueStore } from "@/stores/league";

const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const store = useLeagueStore();
const { teamName } = useLeagueLabels();

const teamId = ref<string | null>(null);
const points = ref(1);
const reason = ref("");

function reset() {
  teamId.value = null;
  points.value = 1;
  reason.value = "";
}

function save() {
  const penalty = {
    id: uid(),
    teamId: teamId.value!,
    points: points.value,
    reason: reason.value.trim()
  };
  store.change(league => league.penalties.push(penalty));
  open.value = false;
}

const remove = (id: string) =>
  store.change(league => {
    league.penalties = league.penalties.filter(p => p.id !== id);
  });
</script>
