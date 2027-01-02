import { acceptHMRUpdate, defineStore } from "pinia";
import { uid } from "quasar";
import { computed, ref } from "vue";

import { serializeLeague } from "@/domain/backup";
import { localDate } from "@/domain/league/dates";
import { hasStaleResults, settlePlayoffs } from "@/domain/league/playoff-plan";
import { createLeague } from "@/domain/league/presets";
import { isRunning } from "@/domain/league/status";
import { leagueTable } from "@/domain/league/view";
import type { League } from "@/domain/league/types";
import type { Sport } from "@/domain/types";
import { leagueDb } from "@/services/db";
import { useDocument } from "@/stores/document";

export const useLeagueStore = defineStore("league", () => {
  const document = useDocument(leagueDb, serializeLeague);
  const { current, add } = document;

  const table = computed(() =>
    current.value ? leagueTable(current.value) : null
  );
  const teamNames = computed(
    () => new Map(current.value?.teams.map(team => [team.id, team.name]))
  );
  const isStarted = computed(
    () => current.value !== null && isRunning(current.value)
  );

  /** Zählt abgelehnte Eingaben, damit die Seite jedes Mal darauf hinweist */
  const refused = ref(0);

  /** Hält in den Play-offs Paarungen und Termine auf dem Stand der Ergebnisse */
  function change(apply: (draft: League) => void) {
    const before = current.value;
    if (!before?.playoffs?.seeds) return document.change(apply);
    const settled = (draft: League) => {
      apply(draft);
      settlePlayoffs(draft, before, localDate(new Date()));
    };
    if (hasStaleResults(document.preview(settled))) refused.value++;
    else document.change(settled);
  }

  async function create(name: string, sport: Sport): Promise<string> {
    const id = uid();
    await add(createLeague(name, id, new Date().toISOString(), sport));
    return id;
  }

  return { ...document, change, refused, table, teamNames, isStarted, create };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useLeagueStore, import.meta.hot));
}
