/**
 * Sicherungsdatei auf dem Laptop.
 *
 * Chrome darf in eine einmal ausgewählte Datei ohne weitere Rückfrage
 * schreiben. Nach einem Neustart der Seite muss die Turnierleitung das einmal
 * per Klick bestätigen. Andere Browser können die Datei nur herunterladen.
 */

type PermissionMode = { mode: "readwrite" };

/** Noch nicht in den TypeScript-Typen für Browser enthalten */
interface WritableHandle extends FileSystemFileHandle {
  queryPermission(options: PermissionMode): Promise<PermissionState>;
  requestPermission(options: PermissionMode): Promise<PermissionState>;
}

interface SaveFilePickerWindow {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle>;
}

const WRITE: PermissionMode = { mode: "readwrite" };

export function canWriteFiles(): boolean {
  return "showSaveFilePicker" in window;
}

export function safeFileName(name: string, extension: string): string {
  const safe = name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return `${safe || "Turnier"}.${extension}`;
}

export const backupFileName = (name: string) => safeFileName(name, "json");

/** Öffnet den Speichern-Dialog, null bei Abbruch */
export async function pickBackupFile(
  suggestedName: string,
  description: string
): Promise<FileSystemFileHandle | null> {
  try {
    const picker = (window as SaveFilePickerWindow).showSaveFilePicker!;
    return await picker({
      suggestedName,
      types: [{ description, accept: { "application/json": [".json"] } }]
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      return null;
    throw error;
  }
}

export async function mayWrite(handle: FileSystemFileHandle) {
  return (
    (await (handle as WritableHandle).queryPermission(WRITE)) === "granted"
  );
}

/** Fragt nach der Erlaubnis. Funktioniert nur direkt nach einem Klick. */
export async function askToWrite(handle: FileSystemFileHandle) {
  return (
    (await (handle as WritableHandle).requestPermission(WRITE)) === "granted"
  );
}

/** Ersetzt den Inhalt. Bricht es ab, bleibt der alte Stand der Datei erhalten. */
export async function writeFile(handle: FileSystemFileHandle, text: string) {
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
}

export function downloadFile(
  name: string,
  text: string,
  type = "application/json"
): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
