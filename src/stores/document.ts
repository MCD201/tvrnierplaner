import { computed, ref, shallowRef, type ShallowRef } from "vue";

import type { Notice } from "@/domain/types";
import {
  askToWrite,
  backupFileName,
  mayWrite,
  pickBackupFile,
  writeFile
} from "@/services/backup-file";
import type { DocumentDb } from "@/services/db";

/**
 * none: keine Datei gewählt, active: wird nach jeder Eingabe geschrieben,
 * paused: Chrome wartet auf die Erlaubnis, failed: Schreiben fehlgeschlagen
 */
export type BackupStatus = "none" | "active" | "paused" | "failed";

const UNDO_LIMIT = 100;

export interface StoredDocument {
  id: string;
  name: string;
  updatedAt: string;
  notice: Notice;
}

/**
 * Das offene Dokument, also ein Turnier oder eine Liga: Speichern im Browser,
 * Sicherungsdatei, Rückgängig und Abgleich mit anderen Fenstern.
 */
export function useDocument<T extends StoredDocument>(
  db: DocumentDb<T>,
  serialize: (document: T) => string
) {
  type Change = (draft: T) => void;

  const list: ShallowRef<T[]> = shallowRef([]);
  const current: ShallowRef<T | null> = shallowRef(null);
  const history: ShallowRef<T[]> = shallowRef([]);
  const saveFailed = ref(false);
  const backupStatus = ref<BackupStatus>("none");
  const backupName = ref("");
  /** Bleibt nach dem Schließen gültig, damit der letzte Stand noch ankommt */
  let backup: { id: string; handle: FileSystemFileHandle } | null = null;

  const canUndo = computed(() => history.value.length > 0);
  // Ein zweites Fenster mit demselben Dokument zeigt Änderungen sofort an.
  const channel = new BroadcastChannel(db.name);
  channel.onmessage = ({ data }: MessageEvent<{ id: string }>) => {
    if (data.id === current.value?.id) void reload(data.id);
    else if (!current.value) void refreshList();
  };

  async function reload(id: string) {
    const stored = (await db.load(id)) ?? null;
    if (current.value?.id !== id) return;
    current.value = stored;
    history.value = [];
  }

  // Schreibt immer nur den neuesten Stand und nie zwei Stände gleichzeitig.
  let pending: T | null = null;
  let writing: Promise<void> | null = null;

  function persist(document: T): Promise<void> {
    pending = document;
    writing ??= flush();
    return writing;
  }

  async function flush() {
    while (pending) {
      const next = pending;
      pending = null;
      try {
        await db.save(next);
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

  async function writeBackup(document: T) {
    if (backup?.id !== document.id || backupStatus.value === "paused") return;
    try {
      await writeFile(backup.handle, serialize(document));
      backupStatus.value = "active";
    } catch {
      backupStatus.value = (await mayWrite(backup.handle).catch(() => false))
        ? "failed"
        : "paused";
    }
  }

  function commit(next: T) {
    next.updatedAt = new Date().toISOString();
    current.value = next;
    void persist(next);
  }

  /** Wendet eine Eingabe auf eine Kopie an, ohne sie zu übernehmen */
  function preview(change: Change): T {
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

  function undo() {
    const previous = history.value.at(-1);
    if (!previous) return;
    history.value = history.value.slice(0, -1);
    // Was schon aushängt, lässt sich nicht zurücknehmen
    commit({ ...structuredClone(previous), notice: current.value!.notice });
  }

  async function refreshList() {
    const all = await db.loadAll();
    list.value = all.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  /** Speichert ein neues Dokument oder ersetzt es durch eine Sicherung */
  async function add(document: T) {
    await db.save(document);
    channel.postMessage({ id: document.id });
    // Bitte an den Browser, die Daten nicht von selbst zu löschen
    void navigator.storage?.persist?.();
  }

  async function remove(id: string) {
    await db.remove(id);
    channel.postMessage({ id });
    await refreshList();
  }

  async function open(id: string): Promise<boolean> {
    await writing;
    const document = await db.load(id);
    current.value = document ?? null;
    history.value = [];
    backup = null;
    backupStatus.value = "none";
    backupName.value = "";
    if (!document) return false;

    const stored = await db.loadHandle(id).catch(() => undefined);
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
    const document = current.value;
    if (!document) return;
    const picked = await pickBackupFile(
      backupFileName(document.name),
      description
    );
    if (!picked) return;
    backup = { id: document.id, handle: picked };
    backupName.value = picked.name;
    backupStatus.value = "active";
    await db.saveHandle(document.id, picked);
    await persist(current.value ?? document);
  }

  async function resumeBackup() {
    if (!backup || !current.value) return;
    if (!(await askToWrite(backup.handle))) return;
    backupStatus.value = "active";
    await persist(current.value);
  }

  const fileText = () => (current.value ? serialize(current.value) : "");

  return {
    list,
    current,
    canUndo,
    saveFailed,
    backupStatus,
    backupName,
    change,
    preview,
    setNotice,
    undo,
    refreshList,
    add,
    remove,
    open,
    close,
    chooseBackup,
    resumeBackup,
    fileText
  };
}

/** Was Bausteine brauchen, die für Turnier und Liga gleich sind */
export type DocumentStore = Pick<
  ReturnType<typeof useDocument<StoredDocument>>,
  "chooseBackup" | "resumeBackup"
> & {
  saveFailed: boolean;
  backupStatus: BackupStatus;
  backupName: string;
  fileText(): string;
};
