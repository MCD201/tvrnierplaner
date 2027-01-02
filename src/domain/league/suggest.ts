import { needsRest, problemsOf } from "./check";
import { dayNumber, isoDate, weekdayOf, weekOf } from "./dates";
import { allFixtures, firstPlayoffDay, regularEnd } from "./playoffs";
import { needsDate } from "./status";
import type { Appointment, Fixture, League } from "./types";

export interface DateSuggestion extends Appointment {
  /** Teams, die in derselben Woche schon spielen */
  sameWeek: string[];
  /** Teams mit weniger als zwei freien Tagen vor oder nach dem Spiel */
  shortRest: string[];
}

const COST = { sameWeek: 14, shortRest: 10 };

/**
 * Freie Heimzeiten für eine Verlegung, nach Datum sortiert. Gewählt werden
 * die, die nah am bisherigen Termin liegen und beiden Teams Pausen lassen.
 */
export function suggestDates(
  l: League,
  fixture: Fixture,
  /** Frühester Tag */
  earliest: string,
  count = 6
): DateSuggestion[] {
  const home = l.teams.find(t => t.id === fixture.home);
  if (!l.from || !l.to || !home) return [];
  const current = l.appointments[fixture.id];
  const wanted = current ?? l.moved[fixture.id];
  const near = dayNumber(wanted?.date ?? earliest);
  const teams = [fixture.home, fixture.away];
  const busy = teams.map(id =>
    allFixtures(l).flatMap(f => {
      const at = l.appointments[f.id];
      const isOwn = f.home === id || f.away === id;
      return f.id !== fixture.id && isOwn && at && needsDate(l, f)
        ? [dayNumber(at.date)]
        : [];
    })
  );
  const teamsWhere = (applies: (day: number) => boolean) =>
    teams.filter((_, i) => busy[i]!.some(applies));

  const found: (DateSuggestion & { cost: number })[] = [];
  const from = fixture.playoff ? firstPlayoffDay(l, earliest) : earliest;
  const first = dayNumber(from > l.from ? from : l.from);
  const last = dayNumber((fixture.playoff ? null : regularEnd(l)) ?? l.to);
  for (let day = first; day <= last; day++) {
    const starts = home.homeTimes
      .filter(t => t.weekday === weekdayOf(day))
      .map(t => t.start);
    for (const start of new Set(starts)) {
      const date = isoDate(day);
      if (current?.date === date && current.start === start) continue;
      if (problemsOf(l, fixture, { date, start }).length > 0) continue;
      const sameWeek = teamsWhere(other => weekOf(other) === weekOf(day));
      const shortRest = teamsWhere(other => needsRest(other, day));
      const cost =
        Math.abs(day - near) +
        sameWeek.length * COST.sameWeek +
        shortRest.length * COST.shortRest;
      found.push({ date, start, sameWeek, shortRest, cost });
    }
  }
  return found
    .toSorted((a, b) => a.cost - b.cost)
    .slice(0, count)
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.start - b.start)
    .map(({ date, start, sameWeek, shortRest }) => ({
      date,
      start,
      sameWeek,
      shortRest
    }));
}
