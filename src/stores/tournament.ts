import { acceptHMRUpdate, defineStore } from "pinia";
import { uid } from "quasar";
import { computed } from "vue";

import { serializeBackup } from "@/domain/backup";
import { createTournament } from "@/domain/sports";
import type { Sport, Tournament } from "@/domain/types";
import { createView } from "@/domain/view";
import { tournamentDb } from "@/services/db";
import { useDocument } from "@/stores/document";

export const useTournamentStore = defineStore("tournament", () => {
  const document = useDocument(tournamentDb, serializeBackup);
  const { current, preview, add } = document;

  const view = computed(() =>
    current.value ? createView(current.value) : null
  );
  const teamNames = computed(
    () => new Map(current.value?.teams.map(team => [team.id, team.name]))
  );
  const hasResults = computed(
    () => Object.keys(current.value?.results ?? {}).length > 0
  );

  /** Gespielte Spiele, deren Teams nach dieser Eingabe nicht mehr stimmen */
  function newConflicts(apply: (draft: Tournament) => void): string[] {
    const known = new Set(view.value?.conflicts);
    return createView(preview(apply)).conflicts.filter(id => !known.has(id));
  }

  async function create(name: string, sport: Sport): Promise<string> {
    const id = uid();
    await add(createTournament(name, id, new Date().toISOString(), sport));
    return id;
  }

  return { ...document, view, teamNames, hasResults, newConflicts, create };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useTournamentStore, import.meta.hot));
}
