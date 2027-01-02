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
            @click="creating = 'tournament'"
          />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="add"
            :label="t('league.list.create')"
            @click="creating = 'league'"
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
            v-if="items.length === 0"
            class="text-center text-grey-8 q-pa-xl"
          >
            <q-icon name="emoji_events" size="48px" class="q-mb-sm" />
            <div>{{ t("list.empty") }}</div>
          </q-card-section>
          <q-list v-else separator>
            <q-item
              v-for="item in items"
              :key="item.id"
              clickable
              :to="`/${PATH[item.kind]}/${item.id}`"
            >
              <q-item-section avatar>
                <q-icon
                  :name="
                    item.kind === 'league' ? 'calendar_month' : 'emoji_events'
                  "
                  color="primary"
                />
              </q-item-section>
              <q-item-section>
                <q-item-label class="text-subtitle1">
                  {{ item.name }}
                </q-item-label>
                <q-item-label caption>{{ item.caption }}</q-item-label>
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

    <q-dialog
      :model-value="creating !== null"
      @update:model-value="creating = null"
    >
      <q-card style="width: 420px">
        <q-form @submit="create">
          <q-card-section class="text-h6">{{ createLabel }}</q-card-section>
          <q-card-section class="q-pt-none">
            <q-input
              v-model="name"
              autofocus
              outlined
              maxlength="80"
              :label="creating === 'league' ? t('league.name') : t('list.name')"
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
              :label="createLabel"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </q-layout>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";

import SportSelect from "@/components/SportSelect.vue";
import { useConfirm } from "@/composables/useConfirm";
import { BackupError, parseAnyBackup, type Backup } from "@/domain/backup";
import { progressOf } from "@/domain/league/status";
import type { League } from "@/domain/league/types";
import type { Sport, Tournament } from "@/domain/types";
import { leagueDb, tournamentDb } from "@/services/db";
import { useLeagueStore } from "@/stores/league";
import { useTournamentStore } from "@/stores/tournament";

type Kind = Backup["kind"];
interface Item {
  kind: Kind;
  id: string;
  name: string;
  caption: string;
  updatedAt: string;
}
const PATH: Record<Kind, string> = { tournament: "turnier", league: "liga" };

const { t, d } = useI18n();
const $q = useQuasar();
const router = useRouter();
const tournaments = useTournamentStore();
const leagues = useLeagueStore();
const confirm = useConfirm();

const fileInput = ref<HTMLInputElement>();
const creating = ref<Kind | null>(null);
const name = ref("");
const sport = ref<Sport>("volleyball");

const refresh = () =>
  Promise.all([tournaments.refreshList(), leagues.refreshList()]);
onMounted(refresh);

const formatDate = (iso: string) =>
  d(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

const progress = (played: number, total: number) =>
  t("list.progress", { played, total });

function toItem(kind: Kind, item: Tournament | League, state: string): Item {
  const { id, updatedAt } = item;
  const caption = [
    ...(kind === "league" ? [t("league.list.kind")] : []),
    t(`sports.names.${item.sport}`),
    t("list.teams", item.teams.length),
    state,
    t("list.changed", { date: formatDate(updatedAt) })
  ].join(" · ");
  return { kind, id, name: item.name, caption, updatedAt };
}

const items = computed(() =>
  [
    ...tournaments.list.map(item =>
      toItem(
        "tournament",
        item,
        item.draw
          ? progress(Object.keys(item.results).length, item.draw.matches.length)
          : t("list.notDrawn")
      )
    ),
    ...leagues.list.map(item =>
      toItem(
        "league",
        item,
        item.fixtures
          ? progress(progressOf(item).played, progressOf(item).total)
          : t("league.list.notPlanned")
      )
    )
  ].toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
);

const createLabel = computed(() =>
  creating.value === "league" ? t("league.list.create") : t("list.create")
);

async function create() {
  const kind = creating.value;
  if (!kind) return;
  const store = kind === "league" ? leagues : tournaments;
  const id = await store.create(name.value.trim(), sport.value);
  await router.push(`/${PATH[kind]}/${id}`);
}

async function remove(item: Item) {
  const sure = await confirm(
    item.kind === "league"
      ? t("league.list.deleteTitle")
      : t("list.deleteTitle"),
    t("list.deleteText", { name: item.name }),
    t("app.delete")
  );
  if (!sure) return;
  await (item.kind === "league" ? leagues : tournaments).remove(item.id);
}

/** Speichert den Inhalt einer Sicherung, false wenn nicht ersetzt werden soll */
async function restore(backup: Backup): Promise<boolean> {
  const { id, updatedAt } = backup.data;
  const existing = await (backup.kind === "league"
    ? leagueDb.load(id)
    : tournamentDb.load(id));
  if (existing) {
    const replace = await confirm(
      t("list.replaceTitle"),
      t("list.replaceText", {
        name: existing.name,
        current: formatDate(existing.updatedAt),
        file: formatDate(updatedAt)
      }),
      t("list.replace")
    );
    if (!replace) return false;
  }
  await (backup.kind === "league"
    ? leagues.add(backup.data)
    : tournaments.add(backup.data));
  return true;
}

async function importFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const backup = parseAnyBackup(await file.text());
    if (!(await restore(backup))) return;
    await refresh();
    $q.notify({
      type: "positive",
      timeout: 2000,
      message: t("list.imported", { name: backup.data.name })
    });
  } catch (error) {
    const problem = error instanceof BackupError ? error.problem : "damaged";
    $q.notify({ type: "negative", message: t(`list.problem.${problem}`) });
  } finally {
    input.value = "";
  }
}
</script>
