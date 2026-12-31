<template>
  <main v-if="tournament" class="beamer" @mousemove="showControls">
    <header>
      <span class="name">{{ tournament.name }}</span>
      <span class="title">{{ page?.title }}</span>
      <span class="numbers">{{ clock }}</span>
    </header>

    <section v-if="page?.kind === 'matches'" class="matches">
      <div v-if="courts.length > 0" class="courts" :style="{ '--n': columns }">
        <article v-for="state in courts" :key="state.court" class="court">
          <h2>{{ t("plan.court", { n: state.court }) }}</h2>
          <BeamerMatch
            v-if="state.current"
            :planned="state.current"
            :label="t('beamer.now')"
            current
          />
          <BeamerMatch
            v-for="(item, i) in state.next.slice(0, state.current ? 1 : 2)"
            :key="item.match.id"
            :planned="item"
            :label="i === 0 ? t('beamer.next') : ''"
          />
          <p v-if="!state.current && state.next.length === 0" class="muted">
            {{ t("beamer.free") }}
          </p>
        </article>
      </div>
      <p v-else class="center">
        {{ hasOpen ? t("beamer.waiting") : t("beamer.done") }}
      </p>
      <footer v-if="latest.length > 0" class="latest">
        <h2>{{ t("beamer.latest") }}</h2>
        <div v-for="item in latest" :key="item.match.id" class="latest-row">
          <span>
            {{ sideName(item, 0) }} {{ t("match.versus") }}
            {{ sideName(item, 1) }}
          </span>
          <strong class="numbers">
            {{ setScore(item.match) }}
          </strong>
        </div>
      </footer>
    </section>

    <section v-else-if="page?.kind === 'tables'" class="tables">
      <article v-for="(group, i) in page.groups" :key="i">
        <h2 v-if="group.title">{{ group.title }}</h2>
        <table class="numbers">
          <thead>
            <tr>
              <th />
              <th class="team">{{ t("tables.team") }}</th>
              <th>{{ t("tables.played") }}</th>
              <th>{{ t("tables.points") }}</th>
              <th v-if="!isGoals">{{ t("tables.sets") }}</th>
              <th>{{ unitName }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in group.rows"
              :key="row.teamId"
              :class="{ muted: group.out.has(row.teamId) }"
            >
              <td>{{ row.rank }}</td>
              <td class="team">{{ teamName(row.teamId) }}</td>
              <td>{{ row.played }}</td>
              <td>
                <strong>{{ n(row.points) }}</strong>
              </td>
              <td v-if="!isGoals">{{ row.setsWon }}:{{ row.setsLost }}</td>
              <td>{{ row.ballsWon }}:{{ row.ballsLost }}</td>
            </tr>
          </tbody>
        </table>
      </article>
    </section>

    <section v-else-if="page?.kind === 'bracket'" class="bracket">
      <article v-for="stage in page.stages" :key="stage.title">
        <h2>{{ stage.title }}</h2>
        <div class="pairings">
          <div v-for="item in stage.items" :key="item.match.id" class="pairing">
            <div
              v-for="side in [0, 1] as const"
              :key="side"
              :class="{
                win: winnerOf(item) === side,
                muted: !item.teamIds[side]
              }"
            >
              <span>{{ sideName(item, side) }}</span>
              <span class="numbers">{{ scoresOf(item.match)?.[side] }}</span>
            </div>
          </div>
        </div>
      </article>
    </section>

    <section v-else-if="page?.kind === 'ranking'" class="ranking">
      <div v-for="(placing, i) in page.placings" :key="i" class="place">
        <strong class="numbers">
          {{
            placing.from === placing.to
              ? t("ranking.place", { n: placing.from })
              : t("ranking.shared", { from: placing.from, to: placing.to })
          }}
        </strong>
        <span>{{ teamName(placing.teamId!) }}</span>
      </div>
    </section>

    <nav :class="{ visible: controls }">
      <q-btn
        round
        color="grey-9"
        :icon="paused ? 'play_arrow' : 'pause'"
        :aria-label="paused ? t('beamer.resume') : t('beamer.pause')"
        @click="paused = !paused"
      />
      <q-btn
        round
        color="grey-9"
        icon="skip_next"
        :aria-label="t('beamer.nextPage')"
        @click="turn(1)"
      />
      <q-btn
        round
        color="grey-9"
        icon="fullscreen"
        :aria-label="t('beamer.fullscreen')"
        @click="toggleFullscreen"
      />
    </nav>
  </main>
  <div v-else-if="loaded" class="center">{{ t("tournament.notFound") }}</div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";

import BeamerMatch from "@/components/BeamerMatch.vue";
import { useLabels } from "@/composables/useLabels";
import { useNow } from "@/composables/useNow";
import { useSport } from "@/composables/useSport";
import { courtStates } from "@/domain/live";
import { winnerSide } from "@/domain/result";
import type { GroupView, MatchView, PlacingView } from "@/domain/view";
import { useTournamentStore } from "@/stores/tournament";

/** Anzeige für die Halle. Ändert nichts und folgt jeder Eingabe im Hauptfenster. */
const { t, d, n } = useI18n();
const route = useRoute("/beamer/[id]");
const store = useTournamentStore();
const { sideName, teamName, matchTitle, setScore, scoresOf } = useLabels();
const { isGoals, unitName } = useSport();
const now = useNow();
const loaded = ref(false);

const SECONDS_PER_PAGE = 15;
const TABLES_PER_PAGE = 4;
const ROWS_PER_TABLE = 12;
const MATCHES_PER_COLUMN = 8;

watch(
  () => route.params.id,
  async id => {
    if (!id) return;
    loaded.value = false;
    await store.open(id);
    loaded.value = true;
  },
  { immediate: true }
);
onBeforeUnmount(store.close);

const tournament = computed(() => store.current);
const clock = computed(() => d(now.value, { timeStyle: "short" }));
const matches = computed(() => store.view?.matches ?? []);
const hasOpen = computed(() => matches.value.some(m => m.status === "open"));
const groups = computed(() => store.view?.groups ?? []);
const groupCount = computed(() => groups.value.length);

const courts = computed(() =>
  tournament.value?.plan && hasOpen.value
    ? courtStates(tournament.value, now.value).filter(
        s => s.court <= tournament.value!.courts || s.current || s.next.length
      )
    : []
);
const columns = computed(() => Math.min(courts.value.length, 4));
const latest = computed(() =>
  matches.value
    .filter(m => tournament.value?.results[m.match.id]?.enteredAt)
    .toSorted((a, b) => {
      const at = (m: MatchView) =>
        tournament.value!.results[m.match.id]!.enteredAt!;
      return at(b).localeCompare(at(a));
    })
    .slice(0, courts.value.length > 4 ? 2 : 3)
);

type TablePart = Pick<GroupView, "rows" | "out"> & { title: string };
type Page = { title: string } & (
  | { kind: "matches" }
  | { kind: "tables"; groups: TablePart[] }
  | { kind: "bracket"; stages: { title: string; items: MatchView[] }[] }
  | { kind: "ranking"; placings: PlacingView[] }
);

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  );

/** Lange Tabellen werden geteilt, damit nichts unten aus dem Bild läuft */
const tables = computed((): TablePart[] => {
  const wildcards = store.view?.wildcards;
  const all: TablePart[] = groups.value.map(({ groupId, rows, out }) => ({
    rows,
    out,
    title: groups.value.length > 1 ? t("match.group", { group: groupId }) : ""
  }));
  if (wildcards)
    all.push({
      ...wildcards,
      title: t("tables.comparison", { rank: wildcards.rank })
    });
  return all.flatMap(table =>
    chunk(table.rows, ROWS_PER_TABLE).map(rows => ({ ...table, rows }))
  );
});

const pages = computed((): Page[] => {
  const result: Page[] = [];
  const placings = store.view?.placings ?? [];
  const finished =
    placings.length > 0 && placings.every(p => p.teamId !== null);
  if (finished)
    for (const part of chunk(placings, 16))
      result.push({
        kind: "ranking",
        title: t("tabs.ranking"),
        placings: part
      });
  if (!finished) result.push({ kind: "matches", title: t("tabs.matches") });

  const groupsDone = groups.value.every(g => g.complete);
  const knockout = matches.value.filter(m => m.match.phase === "knockout");
  const started = knockout.some(m => m.status === "played");
  // Sobald die K.-o.-Runde läuft, interessieren die Tabellen nicht mehr
  if (!started || knockout.length === 0)
    for (const part of chunk(
      tables.value,
      tables.value.some(part => part.rows.length > ROWS_PER_TABLE / 2)
        ? 2
        : TABLES_PER_PAGE
    ))
      result.push({ kind: "tables", title: t("tabs.tables"), groups: part });

  if (knockout.length > 0 && groupsDone) {
    const main = knockout.filter(
      m => m.match.phase === "knockout" && m.match.bestPlace === 1
    );
    const stages: { title: string; items: MatchView[] }[] = [];
    for (const item of main) {
      const title = matchTitle(item.match);
      const last = stages.at(-1);
      if (last?.title === title && last.items.length < MATCHES_PER_COLUMN)
        last.items.push(item);
      else stages.push({ title, items: [item] });
    }
    // Die letzten vier Spalten, davor liegende Runden auf eigenen Seiten
    const extra = stages.length % 4;
    const parts = [
      ...(extra > 0 ? [stages.slice(0, extra)] : []),
      ...chunk(stages.slice(extra), 4)
    ];
    for (const part of parts)
      result.push({
        kind: "bracket",
        title: t("tabs.bracket"),
        stages: part
      });
  }
  return result;
});

const index = ref(0);
const paused = ref(false);
const page = computed(() => pages.value[index.value % pages.value.length]);
const turn = (step: number) => {
  const count = pages.value.length;
  index.value = (index.value + step + count) % count;
};
const timer = setInterval(() => {
  if (!paused.value) turn(1);
}, SECONDS_PER_PAGE * 1000);

const winnerOf = (item: MatchView) => {
  const result = tournament.value?.results[item.match.id];
  return result ? winnerSide(result.sets) : item.walkoverWinner;
};

const controls = ref(false);
let hide: ReturnType<typeof setTimeout> | undefined;
function showControls() {
  controls.value = true;
  clearTimeout(hide);
  hide = setTimeout(() => (controls.value = false), 2500);
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
}

function onKey(event: KeyboardEvent) {
  if (event.key === "ArrowRight") turn(1);
  else if (event.key === "ArrowLeft") turn(-1);
  else if (event.key === " ") paused.value = !paused.value;
  else if (event.key === "f") toggleFullscreen();
  else return;
  event.preventDefault();
}

/** Der Bildschirm soll während der Anzeige nicht ausgehen */
async function stayAwake() {
  if (document.visibilityState !== "visible") return;
  await navigator.wakeLock?.request("screen").catch(() => undefined);
}

onMounted(() => {
  window.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", stayAwake);
  void stayAwake();
});
onBeforeUnmount(() => {
  clearInterval(timer);
  clearTimeout(hide);
  window.removeEventListener("keydown", onKey);
  document.removeEventListener("visibilitychange", stayAwake);
});
</script>

<style scoped>
/* Alles skaliert mit dem Fenster, damit es auf jedem Beamer gleich aussieht */
.beamer {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  font-size: min(1.75vw, 3.1vh);
  line-height: 1.3;
  background: #fff;
}
header {
  display: flex;
  justify-content: space-between;
  gap: 1em;
  padding: 0.5em 1em;
  font-size: 1.4em;
  color: #fff;
  background: var(--q-primary);
}
.title {
  font-weight: 700;
}
section {
  flex: 1;
  min-height: 0;
  padding: 1em;
}
h2 {
  margin: 0 0 0.3em;
  font-size: 1.25em;
  font-weight: 700;
  line-height: 1.2;
}
p {
  margin: 0;
}
.muted {
  color: #616161;
}
.matches {
  display: flex;
  flex-direction: column;
  gap: 1em;
}
.courts {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 0.8em 1em;
  min-height: 0;
}
.court {
  min-width: 0;
}
.latest {
  padding-top: 0.6em;
  border-top: 2px solid #bdbdbd;
}
.latest-row {
  display: flex;
  justify-content: space-between;
  gap: 1em;
}
.tables {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(44%, 1fr));
  align-content: start;
  gap: 1.2em 2em;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  padding: 0.25em 0.4em;
  text-align: right;
  border-bottom: 1px solid #bdbdbd;
}
th {
  font-weight: 500;
}
.team {
  width: 100%;
  max-width: 0;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bracket {
  display: flex;
  gap: 1.2em;
}
.bracket article {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.pairings {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}
.pairing {
  padding: 0.2em 0.5em;
  border: 2px solid #bdbdbd;
  border-radius: 0.3em;
}
.pairing > div {
  display: flex;
  justify-content: space-between;
  gap: 0.5em;
}
.pairing span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.win {
  font-weight: 700;
}
.ranking {
  columns: 2;
  font-size: 1.3em;
}
.place {
  display: flex;
  gap: 0.8em;
  padding: 0.15em 0;
  break-inside: avoid;
}
.place strong {
  min-width: 3em;
  text-align: right;
}
.center {
  display: grid;
  flex: 1;
  place-items: center;
  padding: 2em;
  font-size: 1.5em;
}
nav {
  position: fixed;
  right: 1em;
  bottom: 1em;
  display: flex;
  gap: 0.5em;
  opacity: 0;
  transition: opacity 0.2s;
}
nav.visible,
nav:focus-within {
  opacity: 1;
}
</style>
