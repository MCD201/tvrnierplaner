import { upgradeLeague } from "@/domain/league/backup";
import type { League } from "@/domain/league/types";
import type { Tournament } from "@/domain/types";
import { upgradeStored } from "@/domain/upgrade";

/**
 * Speicherung im Browser. Jedes Turnier und jede Liga ist ein Dokument.
 *
 * Ligen haben eine eigene Datenbank. So bleibt die der Turniere unverändert
 * und funktioniert auch in einem Fenster, das noch eine ältere Version zeigt.
 */

/** Dateiverweise für die Sicherung, Schlüssel ist die ID des Dokuments */
const HANDLES = "backupHandles";

export interface DocumentDb<T> {
  name: string;
  loadAll(): Promise<T[]>;
  load(id: string): Promise<T | undefined>;
  save(document: T): Promise<unknown>;
  remove(id: string): Promise<unknown>;
  loadHandle(id: string): Promise<FileSystemFileHandle | undefined>;
  saveHandle(id: string, handle: FileSystemFileHandle): Promise<unknown>;
}

function createDb<T extends { id: string }>(
  name: string,
  store: string,
  prepare: (stored: T) => T = stored => stored
): DocumentDb<T> {
  let connection: Promise<IDBDatabase> | null = null;

  function connect(): Promise<IDBDatabase> {
    connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(store, { keyPath: "id" });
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

  async function run<R>(
    stores: string | string[],
    mode: IDBTransactionMode,
    action: (tx: IDBTransaction) => IDBRequest<R>
  ): Promise<R> {
    const db = await connect();
    return new Promise<R>((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      const request = action(tx);
      // Erst nach Abschluss der Transaktion ist wirklich gespeichert
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
    });
  }

  return {
    name,
    async loadAll() {
      const stored: T[] = await run(store, "readonly", tx =>
        tx.objectStore(store).getAll()
      );
      return stored.map(prepare);
    },
    async load(id) {
      const stored: T | undefined = await run(store, "readonly", tx =>
        tx.objectStore(store).get(id)
      );
      return stored && prepare(stored);
    },
    save: document =>
      run(store, "readwrite", tx => tx.objectStore(store).put(document)),
    remove: id =>
      run([store, HANDLES], "readwrite", tx => {
        tx.objectStore(HANDLES).delete(id);
        return tx.objectStore(store).delete(id);
      }),
    loadHandle: id =>
      run(HANDLES, "readonly", tx => tx.objectStore(HANDLES).get(id)),
    saveHandle: (id, handle) =>
      run(HANDLES, "readwrite", tx => tx.objectStore(HANDLES).put(handle, id))
  };
}

export const tournamentDb = createDb<Tournament>(
  "tvrnierplaner",
  "tournaments",
  upgradeStored
);
export const leagueDb = createDb<League>(
  "tvrnierplaner-liga",
  "leagues",
  upgradeLeague
);
