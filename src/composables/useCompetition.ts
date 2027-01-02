import {
  computed,
  inject,
  provide,
  type ComputedRef,
  type InjectionKey
} from "vue";

import type { PlayMode, Sport } from "@/domain/types";
import type { DocumentStore } from "@/stores/document";
import { useLeagueStore } from "@/stores/league";
import { useTournamentStore } from "@/stores/tournament";

/**
 * Das offene Turnier oder die offene Liga, für Bausteine, die in beiden
 * vorkommen: Tabelle, Tabellenregeln, Sicherung, Druck.
 */
export interface Competition {
  store: DocumentStore;
  name: ComputedRef<string>;
  sport: ComputedRef<Sport | undefined>;
  /** Spielweise, nach der die Tabelle rechnet */
  mode: ComputedRef<PlayMode | undefined>;
  isSwiss: ComputedRef<boolean>;
  isLeague: boolean;
  /** Ab hier lohnt sich eine Sicherung */
  isStarted: ComputedRef<boolean>;
  teamName: (teamId: string) => string;
}

const KEY: InjectionKey<Competition> = Symbol("competition");

/** Gilt für alle Bausteine unterhalb der aufrufenden Seite */
export function provideLeague(): void {
  const store = useLeagueStore();
  provide(KEY, {
    store,
    name: computed(() => store.current?.name ?? ""),
    sport: computed(() => store.current?.sport),
    mode: computed(() => store.current?.mode),
    isSwiss: computed(() => false),
    isLeague: true,
    isStarted: computed(() => (store.current?.teams.length ?? 0) > 0),
    teamName: id => store.teamNames.get(id) ?? "?"
  });
}

function tournament(): Competition {
  const store = useTournamentStore();
  return {
    store,
    name: computed(() => store.current?.name ?? ""),
    sport: computed(() => store.current?.sport),
    mode: computed(() => store.current?.groupMode),
    isSwiss: computed(() => store.current?.format.kind === "swiss"),
    isLeague: false,
    isStarted: computed(() => !!store.current?.draw),
    teamName: id => store.teamNames.get(id) ?? "?"
  };
}

export const useCompetition = (): Competition => inject(KEY, tournament, true);
