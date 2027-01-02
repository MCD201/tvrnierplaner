import { CRITERIA, type PlayMode, type TableRules } from "./types";

/** Bausteine zum Prüfen von Sicherungsdateien */

export type BackupProblem = "notABackup" | "newerVersion" | "damaged";

export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem);
    this.name = "BackupError";
  }
}

export type Obj = Record<string, unknown>;

export const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
export const isStr = (v: unknown): v is string => typeof v === "string";
export const isCount = (v: unknown, min = 0): v is number =>
  Number.isInteger(v) && (v as number) >= min;
export const isPair = (v: unknown, item: (x: unknown) => boolean) =>
  Array.isArray(v) && v.length === 2 && v.every(item);
export const isOneOf = (v: unknown, options: readonly unknown[]) =>
  options.includes(v);

export function isMode(v: unknown): v is PlayMode {
  return (
    isObj(v) &&
    isOneOf(v.kind, ["timed", "fixed", "bestOf", "goals"]) &&
    typeof v.draws === "boolean" &&
    isCount(v.sets, 1) &&
    isCount(v.setMinutes, 1) &&
    isCount(v.setTarget, 1) &&
    isCount(v.deciderTarget, 1) &&
    isCount(v.minutes, 1)
  );
}

export const isDate = (v: unknown): v is string =>
  isStr(v) &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

const POINTS = [
  "setWin",
  "setDraw",
  "winClear",
  "winNarrow",
  "lossNarrow",
  "lossClear"
] as const;

export const isTableRules = (v: unknown): v is TableRules =>
  isObj(v) &&
  POINTS.every(key => Number.isFinite(v[key])) &&
  Array.isArray(v.order) &&
  v.order.every(c => isOneOf(c, CRITERIA));

export const isResult = (v: unknown, teamIds: ReadonlySet<string>) =>
  isObj(v) &&
  isPair(v.teamIds, id => isStr(id) && teamIds.has(id)) &&
  (v.enteredAt === null || isStr(v.enteredAt)) &&
  Array.isArray(v.sets) &&
  v.sets.every(set => isPair(set, n => isCount(n)));

export const isLots = (v: unknown, teamIds: ReadonlySet<string>) =>
  isObj(v) &&
  Object.values(v).every(
    lot => Array.isArray(lot) && lot.every(id => isStr(id) && teamIds.has(id))
  );
