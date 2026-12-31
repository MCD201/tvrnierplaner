import type { Tournament } from "@/domain/types";
import { upgradeStored } from "@/domain/upgrade";

/** Speicherung im Browser. Jedes Turnier ist ein Dokument. */

const DB_NAME = "tvrnierplaner";
const TOURNAMENTS = "tournaments";
/** Dateiverweise für die Sicherung, Schlüssel ist die Turnier-ID */
const HANDLES = "backupHandles";

let connection: Promise<IDBDatabase> | null = null;

function connect(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(TOURNAMENTS, { keyPath: "id" });
      request.result.createObjectStore(HANDLES);
    };
    request.onsuccess = () => {
      const db = request.result;
      // Eine neuere App-Version in einem anderen Fenster nicht blockieren
      db.onversionchange = () => db.close();
      db.onclose = () => (connection = null);
      resolve(db);
    };
    request.onerror = () => {
      connection = null;
      reject(request.error ?? new Error("IndexedDB unavailable"));
    };
  });
  return connection;
}

async function run<T>(
  stores: string | string[],
  mode: IDBTransactionMode,
  action: (tx: IDBTransaction) => IDBRequest<T>
): Promise<T> {
  const db = await connect();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const request = action(tx);
    // Erst nach Abschluss der Transaktion ist wirklich gespeichert
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
  });
}

export async function loadTournaments(): Promise<Tournament[]> {
  const stored: Tournament[] = await run(TOURNAMENTS, "readonly", tx =>
    tx.objectStore(TOURNAMENTS).getAll()
  );
  return stored.map(upgradeStored);
}

export async function loadTournament(
  id: string
): Promise<Tournament | undefined> {
  const stored: Tournament | undefined = await run(
    TOURNAMENTS,
    "readonly",
    tx => tx.objectStore(TOURNAMENTS).get(id)
  );
  return stored && upgradeStored(stored);
}

export function saveTournament(tournament: Tournament): Promise<unknown> {
  return run(TOURNAMENTS, "readwrite", tx =>
    tx.objectStore(TOURNAMENTS).put(tournament)
  );
}

export function deleteTournament(id: string): Promise<unknown> {
  return run([TOURNAMENTS, HANDLES], "readwrite", tx => {
    tx.objectStore(HANDLES).delete(id);
    return tx.objectStore(TOURNAMENTS).delete(id);
  });
}

export function loadHandle(
  id: string
): Promise<FileSystemFileHandle | undefined> {
  return run(HANDLES, "readonly", tx => tx.objectStore(HANDLES).get(id));
}

export function saveHandle(
  id: string,
  handle: FileSystemFileHandle
): Promise<unknown> {
  return run(HANDLES, "readwrite", tx =>
    tx.objectStore(HANDLES).put(handle, id)
  );
}
