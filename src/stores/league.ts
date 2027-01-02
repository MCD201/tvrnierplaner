import { acceptHMRUpdate, defineStore } from "pinia";
import { uid } from "quasar";
import { computed } from "vue";

import { serializeLeague } from "@/domain/backup";
import { createLeague } from "@/domain/league/presets";
import { isRunning } from "@/domain/league/status";
import { leagueTable } from "@/domain/league/view";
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

  async function create(name: string, sport: Sport): Promise<string> {
    const id = uid();
    await add(createLeague(name, id, new Date().toISOString(), sport));
    return id;
  }

  return { ...document, table, teamNames, isStarted, create };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useLeagueStore, import.meta.hot));
}
