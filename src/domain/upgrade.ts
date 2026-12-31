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

/** Version 2 kannte weder Ausfälle noch gekürzte Spiele */
function fromVersion2(old: Obj): Obj {
  const { results } = old;
  return {
    ...old,
    schemaVersion: 3,
    matchModes: {},
    withdrawals: {},
    results:
      typeof results === "object" && results !== null
        ? Object.fromEntries(
            Object.entries(results).map(([id, result]) => [
              id,
              typeof result === "object" && result !== null
                ? { enteredAt: null, ...result }
                : result
            ])
          )
        : results
  };
}

/** Hebt Daten einer älteren App-Version auf den heutigen Stand */
export function upgrade(data: Obj): Obj {
  const version2 = data.schemaVersion === 1 ? fromVersion1(data) : data;
  return version2.schemaVersion === 2 ? fromVersion2(version2) : version2;
}

/** Für Daten aus dem Browser, die die App selbst gespeichert hat */
export function upgradeStored(stored: Tournament): Tournament {
  return stored.schemaVersion === SCHEMA_VERSION
    ? stored
    : (upgrade(stored as unknown as Obj) as unknown as Tournament);
}
