import { acceptHMRUpdate, defineStore } from "pinia";
import { uid } from "quasar";
import { computed, ref, shallowRef } from "vue";

import { serializeBackup } from "@/domain/backup";
import type { Notice, Sport, Tournament } from "@/domain/types";
import { createView } from "@/domain/view";
import { createTournament } from "@/domain/sports";
import {
  askToWrite,
  backupFileName,
  mayWrite,
  pickBackupFile,
  writeFile
} from "@/services/backup-file";
import {
  deleteTournament,
  loadHandle,
  loadTournament,
  loadTournaments,
  saveHandle,
  saveTournament
} from "@/services/db";

/**
 * none: keine Datei gewählt, active: wird nach jeder Eingabe geschrieben,
 * paused: Chrome wartet auf die Erlaubnis, failed: Schreiben fehlgeschlagen
 */
export type BackupStatus = "none" | "active" | "paused" | "failed";

type Change = (draft: Tournament) => void;

const UNDO_LIMIT = 100;

export const useTournamentStore = defineStore("tournament", () => {
  const list = shallowRef<Tournament[]>([]);
  const current = shallowRef<Tournament | null>(null);
  const history = shallowRef<Tournament[]>([]);
  const saveFailed = ref(false);
  const backupStatus = ref<BackupStatus>("none");
  const backupName = ref("");
  /** Bleibt nach dem Schließen gültig, damit der letzte Stand noch ankommt */
  let backup: { id: string; handle: FileSystemFileHandle } | null = null;

  const view = computed(() =>
    current.value ? createView(current.value) : null
  );
  const teamNames = computed(
    () => new Map(current.value?.teams.map(team => [team.id, team.name]))
  );
  const canUndo = computed(() => history.value.length > 0);
  const hasResults = computed(
    () => Object.keys(current.value?.results ?? {}).length > 0
  );

  // Ein zweites Fenster mit demselben Turnier zeigt Änderungen sofort an.
  const channel = new BroadcastChannel("tvrnierplaner");
  channel.onmessage = ({ data }: MessageEvent<{ id: string }>) => {
    if (data.id === current.value?.id) void reload(data.id);
    else if (!current.value) void refreshList();
  };

  async function reload(id: string) {
    const stored = (await loadTournament(id)) ?? null;
    if (current.value?.id !== id) return;
    current.value = stored;
    history.value = [];
  }

  // Schreibt immer nur den neuesten Stand und nie zwei Stände gleichzeitig.
  let pending: Tournament | null = null;
  let writing: Promise<void> | null = null;

  function persist(tournament: Tournament): Promise<void> {
    pending = tournament;
    writing ??= flush();
    return writing;
  }

  async function flush() {
    while (pending) {
      const next = pending;
      pending = null;
      try {
        await saveTournament(next);
        saveFailed.value = false;
        channel.postMessage({ id: next.id });
      } catch {
        saveFailed.value = true;
      }
      await writeBackup(next);
    }
    writing = null;
  }

  window.addEventListener("beforeunload", event => {
    if (writing) event.preventDefault();
  });

  async function writeBackup(tournament: Tournament) {
    if (backup?.id !== tournament.id || backupStatus.value === "paused") return;
    try {
      await writeFile(backup.handle, serializeBackup(tournament));
      backupStatus.value = "active";
    } catch {
      backupStatus.value = (await mayWrite(backup.handle).catch(() => false))
        ? "failed"
        : "paused";
    }
  }

  function commit(next: Tournament) {
    next.updatedAt = new Date().toISOString();
    current.value = next;
    void persist(next);
  }

  /** Wendet eine Eingabe auf eine Kopie an, ohne sie zu übernehmen */
  function preview(change: Change): Tournament {
    const draft = structuredClone(current.value!);
    change(draft);
    return draft;
  }

  function change(apply: Change) {
    if (!current.value) return;
    const next = preview(apply);
    history.value = [...history.value, current.value].slice(-UNDO_LIMIT);
    commit(next);
  }

  /** Merkt sich, was gerade ausgehängt wird. Zählt nicht als Eingabe. */
  function setNotice(notice: Notice) {
    if (current.value && notice !== current.value.notice)
      commit({ ...current.value, notice });
  }

  /** Gespielte Spiele, deren Teams nach dieser Eingabe nicht mehr stimmen */
  function newConflicts(apply: Change): string[] {
    const known = new Set(view.value?.conflicts);
    return createView(preview(apply)).conflicts.filter(id => !known.has(id));
  }

  function undo() {
    const previous = history.value.at(-1);
    if (!previous) return;
    history.value = history.value.slice(0, -1);
    // Was schon aushängt, lässt sich nicht zurücknehmen
    commit({ ...structuredClone(previous), notice: current.value!.notice });
  }

  async function refreshList() {
    const all = await loadTournaments();
    list.value = all.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async function create(name: string, sport: Sport): Promise<string> {
    const tournament = createTournament(
      name,
      uid(),
      new Date().toISOString(),
      sport
    );
    await saveTournament(tournament);
    // Bitte an den Browser, die Daten nicht von selbst zu löschen
    void navigator.storage?.persist?.();
    return tournament.id;
  }

  async function importTournament(tournament: Tournament) {
    await saveTournament(tournament);
    channel.postMessage({ id: tournament.id });
  }

  async function remove(id: string) {
    await deleteTournament(id);
    channel.postMessage({ id });
    await refreshList();
  }

  async function open(id: string): Promise<boolean> {
    await writing;
    const tournament = await loadTournament(id);
    current.value = tournament ?? null;
    history.value = [];
    backup = null;
    backupStatus.value = "none";
    backupName.value = "";
    if (!tournament) return false;

    const stored = await loadHandle(id).catch(() => undefined);
    if (stored && current.value?.id === id) {
      backup = { id, handle: stored };
      backupName.value = stored.name;
      const allowed = await mayWrite(stored).catch(() => false);
      backupStatus.value = allowed ? "active" : "paused";
    }
    return true;
  }

  function close() {
    current.value = null;
    history.value = [];
  }

  async function chooseBackup(description: string) {
    const tournament = current.value;
    if (!tournament) return;
    const picked = await pickBackupFile(
      backupFileName(tournament.name),
      description
    );
    if (!picked) return;
    backup = { id: tournament.id, handle: picked };
    backupName.value = picked.name;
    backupStatus.value = "active";
    await saveHandle(tournament.id, picked);
    await persist(current.value ?? tournament);
  }

  async function resumeBackup() {
    if (!backup || !current.value) return;
    if (!(await askToWrite(backup.handle))) return;
    backupStatus.value = "active";
    await persist(current.value);
  }

  return {
    list,
    current,
    view,
    teamNames,
    canUndo,
    hasResults,
    saveFailed,
    backupStatus,
    backupName,
    change,
    preview,
    setNotice,
    newConflicts,
    undo,
    refreshList,
    create,
    importTournament,
    remove,
    open,
    close,
    chooseBackup,
    resumeBackup
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useTournamentStore, import.meta.hot));
}
