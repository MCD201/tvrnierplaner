import { SCHEMA_VERSION, type Tournament } from "./types";
import { defaultDay, defaultPlanning, emptyNotice } from "./volleyball";

type Obj = Record<string, unknown>;

/** Version 1 kannte noch keinen Zeitplan */
function fromVersion1(old: Obj): Obj {
  const withSetMinutes = (mode: unknown) =>
    typeof mode === "object" && mode !== null
      ? { setMinutes: 12, ...mode }
      : mode;
  const stageModes = old.stageModes;
  return {
    ...old,
    schemaVersion: 2,
    days: [defaultDay()],
    planning: defaultPlanning(),
    plan: null,
    notice: emptyNotice(),
    groupMode: withSetMinutes(old.groupMode),
    knockoutMode: withSetMinutes(old.knockoutMode),
    stageModes:
      typeof stageModes === "object" && stageModes !== null
        ? Object.fromEntries(
            Object.entries(stageModes).map(([k, v]) => [k, withSetMinutes(v)])
          )
        : stageModes
  };
}

/** Hebt Daten einer älteren App-Version auf den heutigen Stand */
export function upgrade(data: Obj): Obj {
  return data.schemaVersion === 1 ? fromVersion1(data) : data;
}

/** Für Daten aus dem Browser, die die App selbst gespeichert hat */
export function upgradeStored(stored: Tournament): Tournament {
  return stored.schemaVersion === SCHEMA_VERSION
    ? stored
    : (upgrade(stored as unknown as Obj) as unknown as Tournament);
}
