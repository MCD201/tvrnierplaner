<template>
  <q-layout view="hHh lpR fFf">
    <q-header>
      <q-toolbar class="page">
        <q-toolbar-title>{{ t("app.title") }}</q-toolbar-title>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <q-page class="page q-pa-md">
        <div class="row items-center q-gutter-sm q-mb-md">
          <h1 class="text-h5 q-my-none col">{{ t("list.heading") }}</h1>
          <q-btn
            outline
            no-caps
            color="primary"
            icon="upload_file"
            :label="t('list.import')"
            @click="fileInput?.click()"
          />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="add"
            :label="t('list.create')"
            @click="creating = true"
          />
          <input
            ref="fileInput"
            type="file"
            accept=".json,application/json"
            hidden
            @change="importFile"
          />
        </div>

        <q-card flat bordered>
          <q-card-section
            v-if="store.list.length === 0"
            class="text-center text-grey-8 q-pa-xl"
          >
            <q-icon name="emoji_events" size="48px" class="q-mb-sm" />
            <div>{{ t("list.empty") }}</div>
          </q-card-section>
          <q-list v-else separator>
            <q-item
              v-for="item in store.list"
              :key="item.id"
              clickable
              :to="`/turnier/${item.id}`"
            >
              <q-item-section>
                <q-item-label class="text-subtitle1">
                  {{ item.name }}
                </q-item-label>
                <q-item-label caption>{{ describe(item) }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-btn
                  flat
                  round
                  icon="delete"
                  :aria-label="`${t('app.delete')}: ${item.name}`"
                  @click.prevent.stop="remove(item)"
                />
              </q-item-section>
            </q-item>
          </q-list>
        </q-card>
      </q-page>
    </q-page-container>

    <q-dialog v-model="creating">
      <q-card style="width: 420px">
        <q-form @submit="create">
          <q-card-section class="text-h6">{{
            t("list.create")
          }}</q-card-section>
          <q-card-section class="q-pt-none">
            <q-input
              v-model="name"
              autofocus
              outlined
              maxlength="80"
              :label="t('list.name')"
            />
            <SportSelect v-model="sport" class="q-mt-md" />
          </q-card-section>
          <q-card-actions align="right">
            <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
            <q-btn
              type="submit"
              unelevated
              no-caps
              color="primary"
              :disable="!name.trim()"
              :label="t('list.create')"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </q-layout>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";

import SportSelect from "@/components/SportSelect.vue";
import { useConfirm } from "@/composables/useConfirm";
import { BackupError, parseBackup } from "@/domain/backup";
import type { Sport, Tournament } from "@/domain/types";
import { loadTournament } from "@/services/db";
import { useTournamentStore } from "@/stores/tournament";

const { t, d } = useI18n();
const $q = useQuasar();
const router = useRouter();
const store = useTournamentStore();
const confirm = useConfirm();

const fileInput = ref<HTMLInputElement>();
const creating = ref(false);
const name = ref("");
const sport = ref<Sport>("volleyball");

onMounted(store.refreshList);

const formatDate = (iso: string) =>
  d(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

function describe(item: Tournament): string {
  return [
    t(`sports.names.${item.sport}`),
    t("list.teams", item.teams.length),
    item.draw
      ? t("list.progress", {
          played: Object.keys(item.results).length,
          total: item.draw.matches.length
        })
      : t("list.notDrawn"),
    t("list.changed", { date: formatDate(item.updatedAt) })
  ].join(" · ");
}

async function create() {
  const id = await store.create(name.value.trim(), sport.value);
  await router.push(`/turnier/${id}`);
}

async function remove(item: Tournament) {
  const sure = await confirm(
    t("list.deleteTitle"),
    t("list.deleteText", { name: item.name }),
    t("app.delete")
  );
  if (sure) await store.remove(item.id);
}

async function importFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const tournament = parseBackup(await file.text());
    const existing = await loadTournament(tournament.id);
    if (existing) {
      const replace = await confirm(
        t("list.replaceTitle"),
        t("list.replaceText", {
          name: existing.name,
          current: formatDate(existing.updatedAt),
          file: formatDate(tournament.updatedAt)
        }),
        t("list.replace")
      );
      if (!replace) return;
    }
    await store.importTournament(tournament);
    await store.refreshList();
    $q.notify({
      type: "positive",
      timeout: 2000,
      message: t("list.imported", { name: tournament.name })
    });
  } catch (error) {
    const problem = error instanceof BackupError ? error.problem : "damaged";
    $q.notify({ type: "negative", message: t(`list.problem.${problem}`) });
  } finally {
    input.value = "";
  }
}
</script>
