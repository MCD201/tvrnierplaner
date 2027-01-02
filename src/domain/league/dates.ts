import type { DateRange } from "./types";

/**
 * Kalendertage als fortlaufende Zahl. Gerechnet wird in UTC, damit die
 * Zeitumstellung keinen Tag verschiebt.
 */
const MS_PER_DAY = 86_400_000;

export const dayNumber = (date: string): number =>
  Math.round(Date.parse(`${date}T00:00:00Z`) / MS_PER_DAY);

export const isoDate = (day: number): string =>
  new Date(day * MS_PER_DAY).toISOString().slice(0, 10);

/** Kalendertag nach der Uhr des Geräts */
export const localDate = (now: Date): string =>
  new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);

/** 0 ist Montag. Der 1.1.1970 war ein Donnerstag. */
export const weekdayOf = (day: number): number => (((day + 3) % 7) + 7) % 7;

/** Fortlaufende Kalenderwoche, beginnt montags */
export const weekOf = (day: number): number => Math.floor((day + 3) / 7);

export const isBlocked = (date: string, ranges: readonly DateRange[]) =>
  ranges.some(({ from, to }) => from <= date && date <= to);
