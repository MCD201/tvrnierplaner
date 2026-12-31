import type { Rng } from "./draw";
import { createPlanEntries, type PlannerLimits } from "./planner";
import { bestSlots, prerequisites, slotComparer, slotKey } from "./slots";
import { absolute, endOf, playingTimes, startOf } from "./time";
import type { Match, Notice, Plan, PlanEntry, Slot, Tournament } from "./types";
import { cancelledMatches, createView, matchMode } from "./view";

export type ProblemKind =
  /** Zwei Spiele zugleich auf einem Feld */
  | "court"
  /** Ein Team müsste an zwei Orten zugleich sein */
  | "team"
  /** Beginnt, bevor die Teams oder das Schiedsgericht feststehen */
  | "tooEarly"
  | "shortRest"
  | "outsideDay"
  | "inBreak"
  | "unknownCourt"
  | "noReferee"
  /** Das eingeteilte Team ist ausgefallen */
  | "withdrawnReferee"
  | "missing";

export interface PlanProblem {
  kind: ProblemKind;
  matchId: string;
  /** Das andere beteiligte Spiel */
  otherId?: string;
}

const minutesOf = (t: Tournament) => (match: Match) =>
  matchMode(t, match).minutes;

const needsReferee = (t: Tournament) => t.teams.length >= 3;

/** Eingeplante Spiele in zeitlicher Reihenfolge */
export function plannedMatches(
  t: Tournament
): { match: Match; entry: PlanEntry }[] {
  const entries = t.plan?.entries ?? {};
  return (t.draw?.matches ?? [])
    .flatMap(match => {
      const entry = entries[match.id];
      return entry ? { match, entry } : [];
    })
    .toSorted(
      (a, b) =>
        startOf(a.entry) - startOf(b.entry) || a.entry.court - b.entry.court
    );
}

/** Alle Tage mit Spielen, auch solche, für die es keinen Spieltag gibt */
export function planDays(t: Tournament): number[] {
  const count = Math.max(
    t.days.length,
    ...plannedMatches(t).map(({ entry }) => entry.day + 1)
  );
  return Array.from({ length: count }, (_, day) => day);
}

/** Erstellt den Plan neu und nummeriert die Spiele nach ihrer Uhrzeit */
export function generatePlan(
  t: Tournament,
  rng: Rng,
  limits: PlannerLimits
): void {
  const entries = createPlanEntries(
    {
      draw: t.draw!,
      days: t.days,
      rules: t.planning,
      courts: t.courts,
      minutesOf: minutesOf(t)
    },
    rng,
    limits
  );
  t.plan = { entries, edited: false };
  plannedMatches(t).forEach(({ match }, i) => (match.number = i + 1));
  replaceReferees(t);
}

/** Schneller Überschlag, ohne das Turnier zu verändern */
export function estimatePlan(t: Tournament): PlanSummary | null {
  const draft = structuredClone({ draw: t.draw, plan: null });
  const copy: Tournament = { ...t, ...draft };
  generatePlan(copy, Math.random, { tries: 20, maxMs: 80 });
  return summarizePlan(copy);
}

/** Prüft jeden Plan unabhängig davon, ob er automatisch oder von Hand entstand */
export function checkPlan(t: Tournament): PlanProblem[] {
  if (!t.draw || !t.plan) return [];
  const { entries } = t.plan;
  const { matches } = t.draw;
  const problems: PlanProblem[] = [];
  const view = createView(t);
  const mayBeSame = slotComparer(t.draw, view.trace);
  const cancelled = cancelledMatches(view, t);
  const planned = plannedMatches(t).filter(p => !cancelled.has(p.match.id));

  for (const match of matches)
    if (!entries[match.id] && !cancelled.has(match.id))
      problems.push({ kind: "missing", matchId: match.id });

  for (const { match, entry } of planned) {
    const matchId = match.id;
    const end = entry.start + entry.minutes;
    const day = t.days[entry.day];
    if (!day || entry.start < day.from || end > day.to)
      problems.push({ kind: "outsideDay", matchId });
    else if (!playingTimes(day).some(r => entry.start >= r.from && end <= r.to))
      problems.push({ kind: "inBreak", matchId });
    if (entry.court > t.courts)
      problems.push({ kind: "unknownCourt", matchId });
    if (!entry.referee && needsReferee(t))
      problems.push({ kind: "noReferee", matchId });
    if (entry.referee && !t.results[matchId]) {
      const teamId = view.resolve(entry.referee);
      if ((teamId && t.withdrawals[teamId]) || view.isEmpty(entry.referee))
        problems.push({ kind: "withdrawnReferee", matchId });
    }

    const before = new Set(
      [...match.slots, ...(entry.referee ? [entry.referee] : [])].flatMap(
        slot => prerequisites(view.trace(slot), matches)
      )
    );
    for (const otherId of before) {
      const other = entries[otherId];
      if (other && !cancelled.has(otherId) && endOf(other) > startOf(entry)) {
        problems.push({ kind: "tooEarly", matchId, otherId });
        break;
      }
    }
    if (entry.referee && match.slots.some(s => mayBeSame(s, entry.referee!)))
      problems.push({ kind: "team", matchId, otherId: matchId });
  }

  planned.forEach((a, i) => {
    // Mit dem Ergebnis ist ein Spiel vorbei, auch vor seiner Zeit im Plan
    if (t.results[a.match.id]) return;
    for (const b of planned.slice(i + 1)) {
      if (t.results[b.match.id]) continue;
      const gap = startOf(b.entry) - endOf(a.entry);
      // Danach folgen nur noch spätere Spiele. Kürzere davor sind möglich,
      // deshalb zählt der Beginn und nicht das Ende.
      if (gap >= t.planning.minRest && gap >= 0) break;
      const pair = { matchId: b.match.id, otherId: a.match.id };
      const players = b.match.slots.some(x =>
        a.match.slots.some(y => mayBeSame(x, y))
      );
      if (gap >= 0) {
        if (players) problems.push({ kind: "shortRest", ...pair });
        continue;
      }
      if (a.entry.court === b.entry.court)
        problems.push({ kind: "court", ...pair });
      const [refA, refB] = [a.entry.referee, b.entry.referee];
      if (
        players ||
        (refA && b.match.slots.some(s => mayBeSame(s, refA))) ||
        (refB && a.match.slots.some(s => mayBeSame(s, refB))) ||
        (refA && refB && mayBeSame(refA, refB))
      )
        problems.push({ kind: "team", ...pair });
    }
  });
  return problems;
}

export interface RefereeOption {
  slot: Slot;
  /** So oft ist dieser Platz im übrigen Plan schon eingeteilt */
  count: number;
}

/** Wer zur Zeit dieses Spiels frei ist und pfeifen kann, seltene zuerst */
export function refereeOptions(
  t: Tournament,
  matchId: string
): RefereeOption[] {
  const entry = t.plan?.entries[matchId];
  if (!t.draw || !entry) return [];
  const { matches, groups } = t.draw;
  const { entries } = t.plan!;
  const view = createView(t);
  const { trace } = view;
  const traceKey = (slot: Slot) => slotKey(trace(slot));
  const mayBeSame = slotComparer(t.draw, trace);
  const start = startOf(entry);
  const end = endOf(entry);
  const hasKnockout = matches.some(m => m.phase === "knockout");
  /** Weder gespielt noch entfallen */
  const open = new Set(
    view.matches.flatMap(m => (m.status === "open" ? m.match.id : []))
  );

  const isKnownBefore = (slot: Slot) =>
    prerequisites(trace(slot), matches).every(
      id => !open.has(id) || (entries[id] && endOf(entries[id]) <= start)
    );
  const candidates: Slot[] = t.teams.map(team => ({
    kind: "team",
    teamId: team.id
  }));
  if (hasKnockout)
    for (const g of groups)
      g.teamIds.forEach((_, i) =>
        candidates.push({ kind: "rank", groupId: g.id, rank: i + 1 })
      );
  const bests = bestSlots(t.draw);
  candidates.push(...bests);
  // Beim Schweizer System zählt nur die Runde dieses Spiels
  const own = matches.find(m => m.id === matchId)!;
  const isSwiss = t.format.kind === "swiss" && own.phase === "group";
  if (isSwiss && own.round > 1)
    for (let index = 0; index < t.teams.length; index++)
      candidates.push({ kind: "seat", round: own.round, index });
  for (const m of matches)
    if (m.phase === "knockout")
      candidates.push(
        { kind: "winner", matchId: m.id },
        { kind: "loser", matchId: m.id }
      );

  // Ein Platz gilt nur, bis das Team weiterzieht: Aus "1. Gruppe A" wird nach
  // dem Viertelfinale "Sieger Spiel 29".
  const movedOn = new Set<string>();
  for (const m of matches)
    if (
      m.phase === "knockout" &&
      open.has(m.id) &&
      entries[m.id] &&
      startOf(entries[m.id]!) < end
    )
      for (const s of m.slots) movedOn.add(traceKey(s));
  if (hasKnockout)
    for (const g of groups) {
      // Ist die Gruppe schon gespielt, stehen die Teams selbst fest
      if (view.groups.find(v => v.groupId === g.id)?.complete) continue;
      if (isKnownBefore({ kind: "rank", groupId: g.id, rank: 1 }))
        for (const teamId of g.teamIds)
          movedOn.add(slotKey({ kind: "team", teamId }));
    }
  if (bests[0] && isKnownBefore(bests[0]))
    for (const g of groups) {
      const slot: Slot = { kind: "rank", groupId: g.id, rank: bests[0].rank };
      if (trace(slot).kind === "rank") movedOn.add(slotKey(slot));
    }
  // Vor der Auslosung einer Runde steht für jedes Team nur ein Los fest
  if (isSwiss && own.round > 1 && !t.pairings[own.round])
    for (const team of t.teams)
      movedOn.add(slotKey({ kind: "team", teamId: team.id }));

  const busy = matches.flatMap(m => {
    const other = entries[m.id];
    if (!open.has(m.id) && m.id !== matchId) return [];
    if (!other || startOf(other) >= end || endOf(other) <= start) return [];
    const referee = m.id === matchId ? null : other.referee;
    return referee ? [...m.slots, referee] : m.slots;
  });
  const counts = new Map<string, number>();
  for (const [id, other] of Object.entries(entries))
    if (
      id !== matchId &&
      other.referee &&
      (open.has(id) || t.results[id] !== undefined)
    ) {
      const key = traceKey(other.referee);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

  // Mehrere Plätze können dasselbe Team meinen. Der bisher eingeteilte hat
  // Vorrang, sonst der späteste.
  const unique = new Map<string, Slot>();
  for (const slot of candidates) unique.set(traceKey(slot), slot);
  if (entry.referee) {
    const key = traceKey(entry.referee);
    if (unique.has(key)) unique.set(key, entry.referee);
  }

  return [...unique]
    .filter(([key, slot]) => {
      const teamId = view.resolve(slot);
      return (
        !movedOn.has(key) &&
        !(teamId && t.withdrawals[teamId]) &&
        !view.isEmpty(slot) &&
        isKnownBefore(slot) &&
        !busy.some(other => mayBeSame(other, slot))
      );
    })
    .map(([key, slot]) => ({ slot, count: counts.get(key) ?? 0 }))
    .toSorted((a, b) => a.count - b.count);
}

/** Behält das Schiedsgericht, wenn es noch passt, sonst rückt ein freies nach */
function repairReferee(t: Tournament, matchId: string) {
  if (!needsReferee(t)) return;
  const entry = t.plan!.entries[matchId]!;
  const options = refereeOptions(t, matchId);
  const key = entry.referee && slotKey(entry.referee);
  if (options.some(option => slotKey(option.slot) === key)) return;
  entry.referee = options[0]?.slot ?? null;
}

/** Vergibt offene Einsätze neu, deren Team ausgefallen ist */
export function replaceReferees(t: Tournament): void {
  for (const { kind, matchId } of checkPlan(t))
    if (kind === "withdrawnReferee") repairReferee(t, matchId);
}

export interface Place {
  day: number;
  start: number;
  court: number;
}

export function moveMatch(t: Tournament, matchId: string, place: Place): void {
  Object.assign(t.plan!.entries[matchId]!, place);
  repairReferee(t, matchId);
  t.plan!.edited = true;
}

/** Zwei Spiele tauschen Zeit und Feld */
export function swapMatches(
  t: Tournament,
  first: string,
  second: string
): void {
  const { entries } = t.plan!;
  const a = entries[first]!;
  const b = entries[second]!;
  entries[first] = { ...b, minutes: a.minutes };
  entries[second] = { ...a, minutes: b.minutes };
  repairReferee(t, first);
  repairReferee(t, second);
  t.plan!.edited = true;
}

export function setReferee(
  t: Tournament,
  matchId: string,
  referee: Slot | null
): void {
  t.plan!.entries[matchId]!.referee = referee;
  t.plan!.edited = true;
}

/** Übernimmt einen Tausch in der Auslosung auch für die Schiedsgerichte */
export function swapPlanTeams(plan: Plan, first: string, second: string): Plan {
  const swap = (slot: Slot | null): Slot | null => {
    if (slot?.kind !== "team") return slot;
    if (slot.teamId === first) return { ...slot, teamId: second };
    return slot.teamId === second ? { ...slot, teamId: first } : slot;
  };
  return {
    ...plan,
    entries: Object.fromEntries(
      Object.entries(plan.entries).map(([id, entry]) => [
        id,
        { ...entry, referee: swap(entry.referee) }
      ])
    )
  };
}

/** Kurze Prüfsumme (FNV-1a), nur zum Vergleichen */
function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++)
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16);
}

/**
 * Nummer und Uhrzeit für den Aushang. Eine neue Nummer gibt es nur, wenn sich
 * Zeiten, Felder, Schiedsgerichte oder Teamnamen seit dem letzten Druck
 * geändert haben.
 */
export function nextNotice(t: Tournament, now: string): Notice {
  const content = checksum(
    JSON.stringify([
      t.days,
      t.teams.map(team => [team.id, team.name]),
      plannedMatches(t).map(({ match, entry }) => [match, entry]),
      ...(Object.keys(t.withdrawals).length > 0 ? [t.withdrawals] : []),
      ...(Object.keys(t.pairings).length > 0 ? [t.pairings] : [])
    ])
  );
  return content === t.notice.content
    ? t.notice
    : { revision: t.notice.revision + 1, printedAt: now, content };
}

/** Spiele, deren Takt sich seit dem Erstellen des Plans geändert hat */
export function hasOutdatedMinutes(t: Tournament): boolean {
  const current = minutesOf(t);
  return plannedMatches(t).some(
    ({ match, entry }) => entry.minutes !== current(match)
  );
}

/** Im Schweizer System hängen die Einsätze in jeder Runde am Los */
function swissDuties(t: Tournament): { min: number; max: number } {
  const { trace } = createView(t);
  const fixed = new Map(t.teams.map(team => [team.id, 0]));
  const open = new Map<number, Map<number, number>>();
  for (const m of t.draw!.matches)
    for (const { kind, ...slot } of m.slots)
      if (kind === "seat" && "round" in slot && !t.pairings[slot.round])
        open.set(slot.round, open.get(slot.round) ?? new Map());
  for (const { entry } of plannedMatches(t)) {
    const slot = entry.referee && trace(entry.referee);
    if (slot?.kind === "team")
      fixed.set(slot.teamId, (fixed.get(slot.teamId) ?? 0) + 1);
    const seats = slot?.kind === "seat" ? open.get(slot.round) : undefined;
    if (slot?.kind === "seat" && seats)
      seats.set(slot.index, (seats.get(slot.index) ?? 0) + 1);
  }
  let [min, max] = [Math.min(...fixed.values()), Math.max(...fixed.values())];
  for (const seats of open.values()) {
    if (seats.size >= t.teams.length) min += Math.min(...seats.values());
    max += Math.max(0, ...seats.values());
  }
  return { min, max };
}

/** Zählt über alle möglichen Wege durch das Turnier */
function dutiesPerTeam(t: Tournament): { min: number; max: number } {
  if (t.format.kind === "swiss") return swissDuties(t);
  const count = new Map<string, number>();
  const bests = bestSlots(t.draw!);
  for (const { entry } of plannedMatches(t))
    if (entry.referee) {
      const key = slotKey(entry.referee);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  const next = new Map<string, string>();
  for (const m of t.draw!.matches)
    if (m.phase === "knockout")
      for (const slot of m.slots) next.set(slotKey(slot), m.id);

  const known = new Map<string, [number, number]>();
  const along = (slot: Slot): [number, number] => {
    const key = slotKey(slot);
    const done = known.get(key);
    if (done) return done;
    const own = count.get(key) ?? 0;
    const matchId = next.get(key);
    const ways = matchId
      ? [along({ kind: "winner", matchId }), along({ kind: "loser", matchId })]
      : slot.kind === "rank" && slot.rank === bests[0]?.rank
        ? bests.map(along)
        : [[0, 0] as const];
    const result: [number, number] = [
      own + Math.min(...ways.map(w => w[0])),
      own + Math.max(...ways.map(w => w[1]))
    ];
    known.set(key, result);
    return result;
  };
  const totals = t.teams.map(({ id }) => {
    const [least, most] = along({ kind: "team", teamId: id });
    const group = t.draw!.groups.find(g => g.teamIds.includes(id));
    const ranks = (group?.teamIds ?? []).map((_, i) =>
      along({ kind: "rank", groupId: group!.id, rank: i + 1 })
    );
    return [
      least + (group ? Math.min(...ranks.map(r => r[0])) : 0),
      most + (group ? Math.max(...ranks.map(r => r[1])) : 0)
    ] as const;
  });
  return {
    min: Math.min(...totals.map(r => r[0])),
    max: Math.max(...totals.map(r => r[1]))
  };
}

export interface PlanSummary {
  /** Beginn des ersten und Ende des letzten Spiels, mit Tag */
  first: { day: number; minute: number };
  last: { day: number; minute: number };
  /** Minuten über das Ende des letzten Spieltags hinaus */
  overtime: number;
  /** Fälle, in denen ein Team zwei Spiele ohne Pause hat */
  backToBack: number;
  /** Einsätze als Schiedsgericht pro Team, je nach Verlauf des Turniers */
  duties: { min: number; max: number };
}

export function summarizePlan(t: Tournament): PlanSummary | null {
  const view = createView(t);
  const cancelled = cancelledMatches(view, t);
  const planned = plannedMatches(t).filter(p => !cancelled.has(p.match.id));
  const first = planned[0];
  if (!first || !t.draw) return null;
  const last = planned.reduce((a, b) =>
    endOf(b.entry) > endOf(a.entry) ? b : a
  );
  const lastDay = t.days.length - 1;
  const closing = absolute(lastDay, t.days[lastDay]!.to);

  // Gleiche Plätze oder Sieger und Verlierer des vorigen Spiels
  let backToBack = 0;
  const endings = new Map<string, Set<number>>();
  for (const { match, entry } of planned)
    for (const slot of match.slots) {
      const key = slotKey(slot.kind === "seat" ? view.trace(slot) : slot);
      const feeder =
        slot.kind === "winner" || slot.kind === "loser"
          ? t.plan!.entries[slot.matchId]
          : undefined;
      if (
        endings.get(key)?.has(startOf(entry)) ||
        (feeder && endOf(feeder) === startOf(entry))
      )
        backToBack++;
      endings.set(key, (endings.get(key) ?? new Set()).add(endOf(entry)));
    }

  return {
    first: { day: first.entry.day, minute: first.entry.start },
    last: {
      day: last.entry.day,
      minute: last.entry.start + last.entry.minutes
    },
    overtime: Math.max(0, endOf(last.entry) - closing),
    backToBack,
    duties: dutiesPerTeam(t)
  };
}
