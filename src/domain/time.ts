import type { PlanEntry, TimeRange, TournamentDay } from "./types";

export const DAY = 24 * 60;

/** Zeitpunkt auf einer durchgehenden Achse über alle Spieltage */
export const absolute = (day: number, minute: number) => day * DAY + minute;

export const startOf = (entry: PlanEntry) => absolute(entry.day, entry.start);
export const endOf = (entry: PlanEntry) => startOf(entry) + entry.minutes;

export function formatTime(minute: number): string {
  const inDay = ((minute % DAY) + DAY) % DAY;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(inDay / 60))}:${pad(inDay % 60)}`;
}

export function parseTime(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  return Number(match[2]) < 60 && minute < DAY ? minute : null;
}

/** Spielbare Abschnitte eines Tages, also ohne die Pausen */
export function playingTimes(day: TournamentDay): TimeRange[] {
  const ranges: TimeRange[] = [];
  let from = day.from;
  for (const pause of day.breaks.toSorted((a, b) => a.from - b.from)) {
    if (pause.to <= from || pause.from >= day.to) continue;
    if (pause.from > from) ranges.push({ from, to: pause.from });
    from = Math.max(from, pause.to);
  }
  if (from < day.to) ranges.push({ from, to: day.to });
  return ranges;
}
