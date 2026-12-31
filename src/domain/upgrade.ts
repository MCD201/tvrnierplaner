import { SCHEMA_VERSION, type Tournament } from "./types";
import { defaultDay, defaultPlanning, emptyNotice } from "./sports";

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

/** Version 3 kannte nur Volleyball und kein Schweizer System */
function fromVersion3(old: Obj): Obj {
  const isObject = (v: unknown): v is Obj =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  const withDraws = (mode: unknown) =>
    isObject(mode) ? { draws: true, ...mode } : mode;
  const each = (modes: unknown) =>
    isObject(modes)
      ? Object.fromEntries(
          Object.entries(modes).map(([k, v]) => [k, withDraws(v)])
        )
      : modes;
  return {
    ...old,
    schemaVersion: 4,
    pairings: {},
    format: isObject(old.format)
      ? { wildcards: 0, rounds: 5, ...old.format }
      : old.format,
    groupMode: withDraws(old.groupMode),
    knockoutMode: withDraws(old.knockoutMode),
    stageModes: each(old.stageModes),
    matchModes: each(old.matchModes)
  };
}

/** Hebt Daten einer älteren App-Version auf den heutigen Stand */
export function upgrade(data: Obj): Obj {
  const version2 = data.schemaVersion === 1 ? fromVersion1(data) : data;
  const version3 =
    version2.schemaVersion === 2 ? fromVersion2(version2) : version2;
  return version3.schemaVersion === 3 ? fromVersion3(version3) : version3;
}

/** Für Daten aus dem Browser, die die App selbst gespeichert hat */
export function upgradeStored(stored: Tournament): Tournament {
  return stored.schemaVersion === SCHEMA_VERSION
    ? stored
    : (upgrade(stored as unknown as Obj) as unknown as Tournament);
}
