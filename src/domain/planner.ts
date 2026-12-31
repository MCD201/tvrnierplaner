import type { Rng } from "./draw";
import { bestSlots, slotKey } from "./slots";
import { absolute, DAY, playingTimes } from "./time";
import type {
  Draw,
  Match,
  PlanEntry,
  PlanningRules,
  Slot,
  TournamentDay
} from "./types";

/**
 * Erstellt den Zeitplan. Ein Versuch geht die Zeit von vorn nach hinten durch
 * und besetzt freie Felder mit den dringendsten Spielen, die gerade möglich
 * sind. Aus vielen leicht zufälligen Versuchen gewinnt der beste.
 *
 * Gerechnet wird mit Plätzen statt Teams: Zu jedem Zeitpunkt steht jeder Platz
 * für genau ein Team. Nach der Gruppenphase werden aus den Teams "1. Gruppe A"
 * usw., nach einem K.-o.-Spiel "Sieger" und "Verlierer". So ist der Plan bei
 * jedem Ausgang gültig.
 */

export interface PlannerInput {
  draw: Draw;
  days: readonly TournamentDay[];
  rules: PlanningRules;
  courts: number;
  minutesOf: (match: Match) => number;
  /** Nur gesetzt, wenn mitten im Turnier neu verteilt wird */
  resume?: ResumeState;
}

/** Stand, von dem aus der Rest des Turniers geplant wird */
export interface ResumeState {
  /** Vorher beginnt kein neues Spiel */
  from: number;
  /** Nutzbare Felder, ab 1 gezählt */
  courts: ReadonlySet<number>;
  /** Teams, die noch dabei sind, mit ihren bisherigen Einsätzen */
  teams: ReadonlyMap<
    string,
    { busyUntil: number; playedUntil: number; duties: number }
  >;
  /** Feststehende Gruppendritte, die auf den Vergleich der Gruppen warten */
  waiting: readonly string[];
  /** Laufende Spiele, sie behalten Zeit und Feld */
  running: readonly { match: Match; entry: PlanEntry }[];
}

export interface PlannerLimits {
  tries: number;
  /** Danach wird kein weiterer Versuch begonnen */
  maxMs?: number;
}

export type PlanEntries = Record<string, PlanEntry>;

type Range = [least: number, most: number];

/** Umfasst alle Bereiche, denn jedes der Teams kann es sein */
const cover = (ranges: Range[]): Range => [
  Math.min(...ranges.map(r => r[0])),
  Math.max(...ranges.map(r => r[1]))
];

/** Ein Platz im Turnier und was das Team darauf gerade tut */
interface Token {
  slot: Slot;
  /** Ab wann feststeht, wer es ist */
  from: number;
  /** Spielt oder pfeift bis */
  busyUntil: number;
  /** Ende des letzten eigenen Spiels */
  playedUntil: number;
  /** Eigene Spiele ohne Unterbrechung */
  streak: number;
  /** Bisherige Einsätze als Schiedsgericht, je nachdem wer es ist */
  duties: Range;
}

interface Attempt {
  entries: PlanEntries;
  score: number;
}

const isFinal = (m: Match) =>
  m.phase === "knockout" && m.bestPlace === 1 && m.size === 2;

function prepare(input: PlannerInput) {
  const { draw, days, rules, courts, minutesOf, resume } = input;
  const allWindows = days.flatMap((day, i) =>
    playingTimes(day).map(range => ({
      from: absolute(i, range.from),
      to: absolute(i, range.to)
    }))
  );
  const lastDay = days.length - 1;
  const closing = absolute(lastDay, days[lastDay]!.to);
  // Reicht die Zeit nicht, läuft der letzte Tag über. Das wird später gemeldet.
  const last = allWindows.at(-1);
  if (last && last.from >= absolute(lastDay, 0)) last.to = Infinity;
  else allWindows.push({ from: closing, to: Infinity });

  const windows = allWindows
    .map(w => ({ ...w, from: Math.max(w.from, resume?.from ?? 0) }))
    .filter(w => w.to > w.from);

  const knockoutDay = Math.min(rules.knockoutDay, lastDay);
  const hasGroups = draw.groups.length > 0;
  const knockoutFrom = hasGroups ? absolute(knockoutDay, 0) : 0;

  // Minuten, die nach Beginn eines Spiels mindestens noch folgen
  const tail = new Map<string, number>();
  const groupTail = new Map<string, number>();
  for (const m of draw.matches.toReversed()) {
    if (m.phase === "group") continue;
    const length = (tail.get(m.id) ?? 0) + minutesOf(m);
    tail.set(m.id, length);
    for (const slot of m.slots) {
      if (slot.kind === "rank")
        groupTail.set(
          slot.groupId,
          Math.max(groupTail.get(slot.groupId) ?? 0, length)
        );
      else if (slot.kind === "best")
        for (const { id } of draw.groups)
          groupTail.set(id, Math.max(groupTail.get(id) ?? 0, length));
      else if (slot.kind === "winner" || slot.kind === "loser")
        tail.set(slot.matchId, Math.max(tail.get(slot.matchId) ?? 0, length));
    }
  }
  const hasKnockout = draw.matches.some(m => m.phase === "knockout");
  const teamIds = new Set(
    resume?.teams.keys() ?? [
      ...draw.groups.flatMap(g => g.teamIds),
      ...draw.matches.flatMap(m =>
        m.slots.flatMap(s => (s.kind === "team" ? s.teamId : []))
      )
    ]
  );
  const inMatches = bestSlots({ ...draw, placings: [] });
  const bestRank = inMatches[0]?.rank ?? 0;
  const bestCount = Math.max(
    ...inMatches.map(s => s.index),
    draw.groups.filter(g => g.teamIds.length >= bestRank).length
  );
  return {
    resume,
    isSwiss: draw.matches.some(m => m.slots.some(s => s.kind === "seat")),
    bestRank,
    bestCount,
    draw,
    rules,
    courts,
    minutesOf,
    windows,
    closing,
    knockoutFrom,
    tail,
    groupTail,
    hasKnockout,
    teamIds
  };
}

function attempt(p: ReturnType<typeof prepare>, rng: Rng): Attempt {
  const { draw, rules, minutesOf, windows } = p;
  const entries: PlanEntries = {};
  const open = new Set<Match>(draw.matches);
  const courtFree = Array.from({ length: p.courts }, (_, i) =>
    p.resume && !p.resume.courts.has(i + 1) ? Infinity : 0
  );
  const tokens = new Map<string, Token>();
  const events = new Set<number>(windows.map(w => w.from));
  events.add(p.knockoutFrom);
  // Bei zwei Teams bleibt niemand zum Pfeifen übrig
  const needsReferee = p.teamIds.size >= 3;

  const add = (
    slot: Slot,
    from: number,
    playedUntil = -Infinity,
    streak = 0,
    duties: Range = [0, 0]
  ) =>
    tokens.set(slotKey(slot), {
      slot,
      from,
      busyUntil: from,
      playedUntil,
      streak,
      duties: [...duties]
    });
  for (const teamId of p.teamIds) {
    const state = p.resume?.teams.get(teamId);
    const count = state?.duties ?? 0;
    add({ kind: "team", teamId }, 0, state?.playedUntil, 1, [count, count]);
    if (!state) continue;
    tokens.get(slotKey({ kind: "team", teamId }))!.busyUntil = state.busyUntil;
    events.add(state.busyUntil);
    events.add(state.playedUntil + rules.minRest);
  }

  const groupOpen = new Map<string, number>();
  /** Schweizer System: offene Spiele je Runde */
  const roundOpen = new Map<number, number>();
  const teamOpen = new Map<string, number>();
  for (const m of draw.matches) {
    if (m.phase !== "group") continue;
    groupOpen.set(m.groupId, (groupOpen.get(m.groupId) ?? 0) + 1);
    roundOpen.set(m.round, (roundOpen.get(m.round) ?? 0) + 1);
    for (const s of m.slots)
      teamOpen.set(slotKey(s), (teamOpen.get(slotKey(s)) ?? 0) + 1);
  }

  /** Ersetzt Plätze durch andere, von denen noch niemand weiß, wer es wird */
  const exchange = (keys: readonly string[], slots: readonly Slot[]) => {
    const members = keys.flatMap(key => tokens.get(key) ?? []);
    const from = Math.max(0, ...members.map(m => m.busyUntil));
    const playedUntil = Math.max(...members.map(m => m.playedUntil));
    const duties = cover(members.map(m => m.duties));
    for (const key of keys) tokens.delete(key);
    for (const slot of slots) add(slot, from, playedUntil, 1, duties);
    events.add(from);
    events.add(playedUntil + rules.minRest);
  };

  /** Vor jeder Runde des Schweizer Systems wird neu gelost */
  const enterRound = (round: number) => {
    const indexes = draw.matches.flatMap(m =>
      m.slots.flatMap(s =>
        s.kind === "seat" && s.round === round ? s.index : []
      )
    );
    if (indexes.length === 0) return;
    const count = Math.max(p.teamIds.size, ...indexes.map(i => i + 1));
    exchange(
      [...tokens.keys()],
      Array.from({ length: count }, (_, index) => ({
        kind: "seat",
        round,
        index
      }))
    );
  };

  /** Nach dem letzten Gruppenspiel werden aus den Teams Gruppenplätze */
  const finishGroup = (groupId: string) => {
    const { teamIds } = draw.groups.find(g => g.id === groupId)!;
    const keys = teamIds.map(teamId => slotKey({ kind: "team", teamId }));
    exchange(
      keys,
      teamIds.map((_, i) => ({ kind: "rank", groupId, rank: i + 1 }))
    );
    if (p.bestRank === 0 || [...groupOpen.values()].some(n => n > 0)) return;
    exchange(
      [
        ...draw.groups.map(g =>
          slotKey({ kind: "rank", groupId: g.id, rank: p.bestRank })
        ),
        ...(p.resume?.waiting ?? []).map(teamId =>
          slotKey({ kind: "team", teamId })
        )
      ],
      Array.from({ length: p.bestCount }, (_, i) => ({
        kind: "best",
        rank: p.bestRank,
        index: i + 1
      }))
    );
  };

  let score = 0;
  let end = 0;
  const lastSeen = new Map<string, number>();
  /** Lange Leerzeiten zwischen zwei Einsätzen sind lästig */
  const visit = (key: string, from: number, to: number) => {
    const before = lastSeen.get(key);
    if (
      before !== undefined &&
      Math.floor(before / DAY) === Math.floor(from / DAY)
    )
      score += Math.max(0, from - before - 90) / 3;
    lastSeen.set(key, to);
  };

  const urgency = (m: Match, now: number): number => {
    const minutes = minutesOf(m);
    const [a, b] = m.slots.map(s => tokens.get(slotKey(s))!) as [Token, Token];
    let value = rng() * minutes * 1.2;
    if (m.phase === "group") {
      const left = m.slots.map(s => teamOpen.get(slotKey(s))!);
      value +=
        (p.groupTail.get(m.groupId) ?? 0) +
        (Math.max(...left) + 0.3 * Math.min(...left)) * minutes;
    } else {
      // Bei gleicher Dringlichkeit die wichtigeren Spiele später
      value += p.tail.get(m.id)! + Math.min(m.bestPlace, 60) / 60;
    }
    for (const token of [a, b])
      if (token.playedUntil === now) value -= 1.5 * minutes * token.streak;
    return value;
  };

  const canStart = (m: Match, now: number, limit: number): boolean => {
    if (now + minutesOf(m) > limit) return false;
    if (m.phase === "knockout" && now < p.knockoutFrom) return false;
    if (rules.finalAlone && isFinal(m) && (open.size > 1 || now < end))
      return false;
    return m.slots.every(slot => {
      const token = tokens.get(slotKey(slot));
      return (
        token !== undefined &&
        token.busyUntil <= now &&
        token.playedUntil + rules.minRest <= now
      );
    });
  };

  const refereeCost = (token: Token, now: number): number => {
    const idle = Number.isFinite(token.playedUntil)
      ? Math.min(now - Math.max(token.playedUntil, token.from), 240)
      : 0;
    return (
      (token.duties[0] + token.duties[1]) * 50 +
      (token.slot.kind === "winner" ? 30 : 0) +
      idle / 10 +
      rng() * 20
    );
  };

  const commit = (
    m: Match,
    now: number,
    court: number,
    referee: Token | null
  ) => {
    const minutes = minutesOf(m);
    const finish = now + minutes;
    const day = Math.floor(now / DAY);
    entries[m.id] = {
      day,
      start: now - day * DAY,
      minutes,
      court: court + 1,
      referee: referee?.slot ?? null
    };
    open.delete(m);
    courtFree[court] = finish;
    events.add(finish);
    events.add(finish + rules.minRest);
    end = Math.max(end, finish);

    if (referee) {
      referee.busyUntil = finish;
      referee.duties[0]++;
      referee.duties[1]++;
      const key = slotKey(referee.slot);
      if (referee.slot.kind === "team") visit(key, now, finish);
    }
    const streaks = m.slots.map(slot => {
      const token = tokens.get(slotKey(slot))!;
      const streak = token.playedUntil === now ? token.streak + 1 : 1;
      score += streak === 1 ? 0 : streak === 2 ? 100 : 300;
      token.streak = streak;
      token.busyUntil = finish;
      token.playedUntil = finish;
      if (slot.kind === "team") visit(slotKey(slot), now, finish);
      return streak;
    });

    if (m.phase === "group") {
      for (const s of m.slots)
        teamOpen.set(slotKey(s), teamOpen.get(slotKey(s))! - 1);
      const left = groupOpen.get(m.groupId)! - 1;
      groupOpen.set(m.groupId, left);
      roundOpen.set(m.round, roundOpen.get(m.round)! - 1);
      return left === 0 && p.hasKnockout ? m.groupId : null;
    }
    const keys = m.slots.map(slotKey);
    const duties = cover(keys.map(key => tokens.get(key)!.duties));
    for (const key of keys) tokens.delete(key);
    const streak = Math.max(...streaks);
    add({ kind: "winner", matchId: m.id }, finish, finish, streak, duties);
    add({ kind: "loser", matchId: m.id }, finish, finish, streak, duties);
    return null;
  };

  for (const { match, entry } of p.resume?.running ?? []) {
    const referee = entry.referee && tokens.get(slotKey(entry.referee));
    const group = commit(
      match,
      absolute(entry.day, entry.start),
      entry.court - 1,
      referee ?? null
    );
    if (group) finishGroup(group);
  }

  // Beim Neuverteilen kann die nächste Runde schon die erste sein
  const rounds = [...roundOpen.keys()].toSorted((a, b) => a - b);
  let entered = 0;
  const advance = () => {
    while (entered < rounds.length) {
      const round = rounds[entered]!;
      if (entered > 0 && roundOpen.get(rounds[entered - 1]!)! > 0) return;
      enterRound(round);
      entered++;
    }
  };
  if (p.isSwiss) advance();

  let now = windows[0]!.from;
  while (open.size > 0) {
    const window = windows.find(w => now >= w.from && now < w.to);
    const free = courtFree.flatMap((until, i) => (until <= now ? i : []));
    if (window && free.length > 0) {
      const ready = [...open]
        .filter(m => canStart(m, now, window.to))
        .map(m => ({ m, value: urgency(m, now) }))
        .toSorted((a, b) => b.value - a.value);
      // Jedes Spiel braucht zwei Teams und eines, das pfeift
      const idle = [...tokens.values()].filter(k => k.busyUntil <= now);
      const limit = needsReferee
        ? Math.min(free.length, Math.floor(idle.length / 3))
        : free.length;
      const used = new Set<string>();
      const chosen: Match[] = [];
      for (const { m } of ready) {
        if (chosen.length === limit) break;
        const keys = m.slots.map(slotKey);
        if (keys.some(key => used.has(key))) continue;
        keys.forEach(key => used.add(key));
        chosen.push(m);
      }

      const available = idle
        .filter(token => !used.has(slotKey(token.slot)))
        .map(token => ({ token, cost: refereeCost(token, now) }))
        .toSorted((a, b) => a.cost - b.cost)
        .map(({ token }) => token);
      const finished: string[] = [];
      chosen.forEach((m, i) => {
        const referee = available[i] ?? null;
        const group = commit(m, now, free[i]!, referee);
        if (group) finished.push(group);
      });
      // Erst jetzt, damit alle Einsätze dieses Zeitpunkts berücksichtigt sind
      finished.forEach(finishGroup);
      if (p.isSwiss) advance();
    }
    let next = Infinity;
    for (const event of events) {
      if (event > now) next = Math.min(next, event);
      else events.delete(event);
    }
    if (next === Infinity) throw new Error("No feasible plan");
    now = next;
  }

  const [least, most] = cover([...tokens.values()].map(k => k.duties));
  const spread = most - least;
  score += Math.max(0, spread - 1) * 100 + spread * 10;
  score += end * 10 + Math.max(0, end - p.closing) * 1000;
  return { entries, score };
}

export function createPlanEntries(
  input: PlannerInput,
  rng: Rng,
  { tries, maxMs = Infinity }: PlannerLimits
): PlanEntries {
  const prepared = prepare(input);
  const stopAt = performance.now() + maxMs;
  let best = attempt(prepared, rng);
  for (let i = 1; i < tries && performance.now() < stopAt; i++) {
    const next = attempt(prepared, rng);
    if (next.score < best.score) best = next;
  }
  return best.entries;
}
