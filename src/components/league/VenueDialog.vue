<template>
  <q-dialog v-model="open" @before-show="reset">
    <q-card style="width: 520px">
      <q-form @submit="save">
        <q-card-section class="text-h6">
          {{ venue ? t("league.venues.edit") : t("league.venues.add") }}
        </q-card-section>
        <q-card-section class="q-pt-none stack">
          <q-input
            v-model="draft.name"
            outlined
            dense
            autofocus
            maxlength="60"
            :label="t('league.venues.name')"
          />
          <q-input
            v-model="draft.address"
            outlined
            dense
            maxlength="120"
            :label="t('league.venues.address')"
          />
          <NumberInput
            v-model="draft.fields"
            dense
            :min="1"
            :max="20"
            :label="t('league.venues.fields')"
          />
          <BlockedDates
            ref="blocked"
            v-model="draft.blocked"
            :title="t('league.venues.blocked')"
          />
          <div v-if="venue && users.length > 0" class="text-caption">
            {{ t("league.venues.inUse", { teams: teamList(users) }) }}
          </div>
        </q-card-section>
        <q-card-actions>
          <q-btn
            v-if="venue"
            flat
            no-caps
            color="negative"
            :disable="users.length > 0"
            :label="t('league.venues.remove')"
            @click="remove"
          />
          <q-space />
          <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            :disable="!draft.name.trim()"
            :label="t('league.teams.save')"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { uid } from "quasar";
import { computed, nextTick, ref } from "vue";
import { useI18n } from "vue-i18n";

import BlockedDates from "@/components/league/BlockedDates.vue";
import NumberInput from "@/components/NumberInput.vue";
import { useLeagueLabels } from "@/composables/useLeagueLabels";
import type { Venue } from "@/domain/league/types";
import { useLeagueStore } from "@/stores/league";

const open = defineModel<boolean>({ required: true });
/** null: eine neue Halle */
const { venue } = defineProps<{ venue: Venue | null }>();
const { t } = useI18n();
const store = useLeagueStore();
const { teamList } = useLeagueLabels();

const blank = (): Venue => ({
  id: uid(),
  name: "",
  address: "",
  fields: 1,
  blocked: []
});
const draft = ref(blank());
const blocked = ref<InstanceType<typeof BlockedDates>>();
const reset = () =>
  (draft.value = venue ? { ...venue, blocked: [...venue.blocked] } : blank());

const users = computed(() =>
  (store.current?.teams ?? [])
    .filter(team => team.venueId === venue?.id)
    .map(team => team.id)
);

async function save() {
  blocked.value?.add();
  await nextTick();
  const next = JSON.parse(JSON.stringify(draft.value)) as Venue;
  next.name = next.name.trim();
  next.address = next.address.trim();
  store.change(league => {
    const i = league.venues.findIndex(v => v.id === next.id);
    if (i === -1) league.venues.push(next);
    else league.venues[i] = next;
  });
  open.value = false;
}

function remove() {
  const id = venue?.id;
  store.change(league => {
    league.venues = league.venues.filter(v => v.id !== id);
  });
  open.value = false;
}
</script>
