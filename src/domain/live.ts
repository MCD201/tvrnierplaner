import type { Rng } from "./draw";
import { plannedMatches, replaceReferees, type Place } from "./plan";
import { createPlanEntries, type PlannerLimits } from "./planner";
import type { Planned } from "./schedule";
import { prerequisites, slotComparer } from "./slots";
import { absolute, DAY, endOf, playingTimes, startOf } from "./time";
import type {
  Draw,
  Match,
  PlayMode,
  Slot,
  Tournament,
  Withdrawal
} from "./types";
import { cancelledMatches, createView, matchMode } from "./view";

/** Alles, was am Turniertag vom Plan abweicht: Verzug, Feldausfall, Teamausfall */

const isoDay = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");

/** Eingeplante Spiele, die noch stattfinden */
export function openMatches(t: Tournament): Planned[] {
  const cancelled = cancelledMatches(createView(t), t);
  return plannedMatches(t).filter(
    ({ match }) => !t.results[match.id] && !cancelled.has(match.id)
  );
}

/** Ohne Termin gilt heute als Spieltag, sobald heute Ergebnisse kommen */
const MAX_GUESSED_DELAY = 180;

/** Zeitpunkt auf der Achse des Plans, null wenn heute nicht gespielt wird */
export function planTime(t: Tournament, now: Date): number | null {
  const today = isoDay(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const dated = t.days.findIndex(day => day.date === today);
  if (dated >= 0) return absolute(dated, minute);

  const enteredToday = Object.values(t.results).some(
    r => r.enteredAt && isoDay(new Date(r.enteredAt)) === today
  );
  const next = openMatches(t)[0]?.entry;
  if (!enteredToday || !next || t.days[next.day]?.date !== null) return null;
  const time = absolute(next.day, minute);
  // Beim Ausprobieren am Abend ist das kein Verzug von zehn Stunden
  return time - startOf(next) > MAX_GUESSED_DELAY ? null : time;
}

export interface CourtState {
  court: number;
  /** Das erste offene Spiel, wenn seine Zeit gekommen ist */
  current: Planned | null;
  next: Planned[];
  /** Minuten, um die dieses Feld hinterherhinkt */
  delay: number;
}

export function courtStates(t: Tournament, now: Date): CourtState[] {
  const time = planTime(t, now);
  const open = openMatches(t);
  const today =
    time === null ? (open[0]?.entry.day ?? 0) : Math.floor(time / DAY);
  const all = plannedMatches(t);
  const count = Math.max(t.courts, ...all.map(p => p.entry.court));
  return Array.from({ length: count }, (_, i) => {
    const court = i + 1;
    const mine = open.filter(
      p => p.entry.court === court && p.entry.day === today
    );
    const first = mine[0];
    if (time === null || !first)
      return { court, current: null, next: mine, delay: 0 };

    // Das Spiel davor war erst zu Ende, als sein Ergebnis eingetragen wurde
    const before = all.findLast(
      p =>
        p.entry.court === court &&
        p.entry.day === today &&
        startOf(p.entry) < startOf(first.entry) &&
        t.results[p.match.id]
    );
    const entered = before && t.results[before.match.id]!.enteredAt;
    const enteredAt = entered ? new Date(entered) : null;
    const lateStart =
      enteredAt && isoDay(enteredAt) === isoDay(now)
        ? absolute(today, enteredAt.getHours() * 60 + enteredAt.getMinutes()) -
          startOf(first.entry)
        : 0;
    const isDue = startOf(first.entry) <= time;
    return {
      court,
      current: isDue ? first : null,
      next: isDue ? mine.slice(1) : mine,
      delay: Math.max(0, lateStart, time - endOf(first.entry))
    };
  });
}

/** Laufende Spiele: an der Reihe, und beide Teams stehen fest */
function runningMatches(t: Tournament, time: number | null): Planned[] {
  if (time === null) return [];
  const { resolve } = createView(t);
  const seen = new Set<number>();
  return openMatches(t).filter(({ match, entry }) => {
    if (seen.has(entry.court)) return false;
    seen.add(entry.court);
    return (
      startOf(entry) <= time && match.slots.every(s => resolve(s) !== null)
    );
  });
}

/** Entfallene Spiele geben ihr Feld frei */
function dropCancelled(t: Tournament) {
  for (const id of cancelledMatches(createView(t), t))
    delete t.plan!.entries[id];
}

/** Frühester Beginn ab `start`, der nicht in eine Pause fällt */
function fit(t: Tournament, day: number, start: number, minutes: number) {
  const known = t.days[day];
  if (!known) return start;
  const ranges = playingTimes(known);
  for (const [i, range] of ranges.entries()) {
    const from = Math.max(start, absolute(day, range.from));
    // Am Ende des Tages darf überzogen werden, das wird gemeldet
    const to = i === ranges.length - 1 ? Infinity : absolute(day, range.to);
    if (from + minutes <= to) return from;
  }
  return start;
}

const isFinal = (m: Match) =>
  m.phase === "knockout" && m.bestPlace === 1 && m.size === 2;

interface Reflow {
  /** Verzug je Feld in Minuten */
  delay: (court: number) => number;
  /** Lücken schließen, statt nur nach hinten zu schieben */
  compact: boolean;
  /** Neue Dauer einzelner Spiele */
  minutes?: ReadonlyMap<string, number>;
}

/**
 * Schiebt offene Spiele, Felder und Reihenfolge bleiben. Der Verzug trifft das
 * nächste Spiel jedes Felds, alle weiteren weichen nur aus, soweit es sein
 * muss. Lücken und Pausen fangen Verzug also auf.
 */
function reflow(t: Tournament, { delay, compact, minutes }: Reflow): void {
  dropCancelled(t);
  const open = openMatches(t);
  const first = open[0];
  if (!first || !t.draw) return;
  const { trace } = createView(t);
  const mayBeSame = slotComparer(t.draw, trace);
  const seen = new Set<number>();
  const firstWaveEnds = endOf(first.entry);
  const dayStart = new Map<number, number>();
  for (const { entry } of plannedMatches(t))
    if (!dayStart.has(entry.day)) dayStart.set(entry.day, startOf(entry));

  interface Placed {
    match: Match;
    referee: Slot | null;
    court: number;
    /** Ursprüngliches und neues Ende */
    oldEnd: number;
    end: number;
  }
  const placed: Placed[] = [];
  for (const { match, entry } of open) {
    const old = startOf(entry);
    const oldEnd = endOf(entry);
    const isFirst = !seen.has(entry.court);
    seen.add(entry.court);
    const isNext =
      isFirst && entry.day === first.entry.day && old < firstWaveEnds;
    const length = minutes?.get(match.id) ?? entry.minutes;

    let start = old;
    if (isNext) start += delay(entry.court);
    else if (compact)
      start =
        entry.day === first.entry.day
          ? startOf(first.entry)
          : dayStart.get(entry.day)!;
    const before = new Set(
      [...match.slots, ...(entry.referee ? [entry.referee] : [])].flatMap(
        slot => prerequisites(trace(slot), t.draw!.matches)
      )
    );
    const alone = t.planning.finalAlone && isFinal(match);
    for (const other of placed) {
      // Was sich schon vorher überschnitt, war so gewollt
      const gap = old - other.oldEnd;
      const rest = Math.min(t.planning.minRest, gap);
      if (gap < 0 || other.end + rest <= start) continue;
      const players = match.slots.some(a =>
        other.match.slots.some(b => mayBeSame(a, b))
      );
      const shared =
        players ||
        alone ||
        other.court === entry.court ||
        before.has(other.match.id) ||
        (entry.referee &&
          [
            ...other.match.slots,
            ...(other.referee ? [other.referee] : [])
          ].some(s => mayBeSame(entry.referee!, s))) ||
        (other.referee && match.slots.some(s => mayBeSame(other.referee!, s)));
      if (shared) start = Math.max(start, other.end + (players ? rest : 0));
    }
    if (start !== old || length > entry.minutes)
      start = fit(t, entry.day, start, length);
    placed.push({
      match,
      referee: entry.referee,
      court: entry.court,
      oldEnd,
      end: start + length
    });
    entry.start = start - absolute(entry.day, 0);
    entry.minutes = length;
  }
}

/** Verschiebt offene Spiele nach hinten, wahlweise nur ausgehend von einem Feld */
export function shiftPlan(
  t: Tournament,
  delay: number | ((court: number) => number),
  court: number | null = null
): void {
  const of = typeof delay === "number" ? () => delay : delay;
  reflow(t, {
    delay: c => (court === null || court === c ? of(c) : 0),
    compact: false
  });
  t.plan!.edited = true;
}

export type Shortened = Partial<
  Record<Match["phase"], Pick<PlayMode, "sets" | "setMinutes" | "minutes">>
>;

/** Runden mit eigener Spielweise, etwa das Finale, werden nie gekürzt */
const hasOwnMode = (t: Tournament, match: Match) =>
  match.phase === "knockout" &&
  !t.matchModes[match.id] &&
  matchMode(t, match) !== t.knockoutMode;

/** Offene Spiele, die sich noch kürzen lassen. Laufende gehören nicht dazu. */
export function shortenable(t: Tournament, time: number | null): Match[] {
  const running = new Set(runningMatches(t, time).map(p => p.match.id));
  return openMatches(t).flatMap(({ match }) =>
    running.has(match.id) || hasOwnMode(t, match) ? [] : match
  );
}

export function shortenPlan(
  t: Tournament,
  changes: Shortened,
  delay: number,
  time: number | null
): void {
  const minutes = new Map<string, number>();
  for (const match of shortenable(t, time)) {
    const change = changes[match.phase];
    if (!change) continue;
    t.matchModes[match.id] = { ...matchMode(t, match), ...change };
    minutes.set(match.id, change.minutes);
  }
  reflow(t, { delay: () => delay, compact: true, minutes });
  t.plan!.edited = true;
}

/** needsLot: Ein Gleichstand muss erst gelost werden */
export type RedistributeResult = "ok" | "needsLot" | "impossible";

/** Plant alle offenen Spiele neu. Gespielte und laufende bleiben, wie sie sind. */
export function redistribute(
  t: Tournament,
  options: { from: number; courts: readonly number[]; time: number | null },
  rng: Rng,
  limits: PlannerLimits
): RedistributeResult {
  if (!t.draw || !t.plan || options.courts.length === 0) return "impossible";
  const courts = new Set(options.courts);
  const view = createView(t);
  const running = runningMatches(t, options.time).filter(p =>
    courts.has(p.entry.court)
  );

  // Der Rest als eigenes kleines Turnier: Was feststeht, wird zum Team
  const matches = view.matches.flatMap(({ match, status }): Match[] =>
    status === "open"
      ? [{ ...match, slots: match.slots.map(view.trace) as [Slot, Slot] }]
      : []
  );
  if (matches.length === 0) return "ok";
  const complete = new Set(
    view.groups.filter(g => g.complete).map(g => g.groupId)
  );
  const allComplete = view.groups.every(g => g.complete);
  if (
    matches.some(m =>
      m.slots.some(
        s =>
          (s.kind === "rank" && complete.has(s.groupId)) ||
          (s.kind === "best" && allComplete)
      )
    )
  )
    return "needsLot";

  const teams = new Map(
    t.teams
      .filter(team => !t.withdrawals[team.id])
      .map(team => [
        team.id,
        { busyUntil: 0, playedUntil: -Infinity, duties: 0 }
      ])
  );
  for (const { match, entry } of plannedMatches(t)) {
    const result = t.results[match.id];
    if (!result) continue;
    const end = Math.min(endOf(entry), options.from);
    for (const id of result.teamIds) {
      const team = teams.get(id);
      if (!team) continue;
      team.busyUntil = Math.max(team.busyUntil, end);
      team.playedUntil = Math.max(team.playedUntil, end);
    }
    const referee = entry.referee && view.resolve(entry.referee);
    const team = referee ? teams.get(referee) : undefined;
    if (team) {
      team.duties++;
      team.busyUntil = Math.max(team.busyUntil, end);
    }
  }

  const draw: Draw = {
    matches,
    placings: [],
    groups: t.draw.groups.map(g => ({
      ...g,
      teamIds: g.teamIds.filter(id => teams.has(id))
    }))
  };
  const byId = new Map(matches.map(m => [m.id, m]));
  let entries;
  try {
    entries = createPlanEntries(
      {
        draw,
        days: t.days,
        rules: t.planning,
        courts: Math.max(t.courts, ...options.courts),
        minutesOf: m =>
          running.find(p => p.match.id === m.id)?.entry.minutes ??
          matchMode(t, m).minutes,
        resume: {
          from: options.from,
          courts,
          teams,
          waiting: view.wildcards
            ? view.groups.flatMap(g => {
                const teamId = g.complete && g.rows[view.wildcards!.rank - 1];
                return teamId && teams.has(teamId.teamId) ? teamId.teamId : [];
              })
            : [],
          running: running.map(({ match, entry }) => ({
            match: byId.get(match.id)!,
            entry: {
              ...entry,
              referee: entry.referee && view.trace(entry.referee)
            }
          }))
        }
      },
      rng,
      limits
    );
  } catch {
    return "impossible";
  }
  dropCancelled(t);
  for (const { match, entry } of running) entries[match.id] = { ...entry };
  t.plan = { entries: { ...t.plan.entries, ...entries }, edited: true };
  return "ok";
}

export interface PlanChange {
  match: Match;
  from: Place | null;
  /** null: entfällt */
  to: Place | null;
}

/** Was sich an offenen Spielen ändert, für die Vorschau */
export function planChanges(before: Tournament, after: Tournament) {
  const changes: PlanChange[] = [];
  const keys = ["day", "start", "court"] as const;
  for (const match of after.draw?.matches ?? []) {
    const from = before.plan?.entries[match.id] ?? null;
    const to = after.plan?.entries[match.id] ?? null;
    if (keys.some(key => from?.[key] !== to?.[key]))
      changes.push({ match, from, to });
  }
  const order = (c: PlanChange) => {
    const place = c.to ?? c.from!;
    return absolute(place.day, place.start) + place.court / 100;
  };
  return changes.toSorted((a, b) => order(a) - order(b));
}

/** Welche Wertungen für ein Team in Frage kommen, übliche zuerst */
export function withdrawalOptions(t: Tournament, teamId: string): Withdrawal[] {
  if (t.format.kind === "swiss") return ["lost"];
  const group = createView(t).groups.find(g =>
    g.rows.some(row => row.teamId === teamId)
  );
  return group && !group.complete ? ["void", "lost"] : ["knockout"];
}

export function withdraw(
  t: Tournament,
  teamId: string,
  kind: Withdrawal
): void {
  t.withdrawals[teamId] = kind;
  if (t.plan) replaceReferees(t);
}

export function reinstate(t: Tournament, teamId: string): void {
  delete t.withdrawals[teamId];
}
