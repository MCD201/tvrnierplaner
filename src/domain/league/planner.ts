import { shuffle, type Rng } from "../draw";
import { dayNumber, isBlocked, isoDate, weekdayOf, weekOf } from "./dates";
import { pairings, roundCount } from "./fixtures";
import { regularEnd } from "./playoffs";
import type { Appointment, Fixture, League } from "./types";

/**
 * Terminplan einer Saison.
 *
 * Zuerst bekommt jeder Spieltag eine Kalenderwoche, danach verbessert eine
 * Suche den Plan in kleinen Schritten: ein Spiel verlegen, das Heimrecht
 * tauschen, zwei Spieltage tauschen. Regeln, die immer gelten, verletzt sie
 * dabei nie. Passt ein Spiel nirgends hin, bleibt es ohne Termin.
 */

/** Was wie stark stört. Nur das Verhältnis zueinander zählt. */
const COST = {
  noDate: 3000,
  sameWeek: 120,
  /** Weniger als zwei freie Tage dazwischen */
  shortRest: 40,
  legOrder: 25,
  threeInRow: 20,
  twoInRow: 3,
  awayFromRound: 6,
  sharedVenue: 4,
  idleWeeks: 1,
  unfairHome: 60
};

interface Slot {
  /** Tage seit Saisonbeginn */
  day: number;
  week: number;
  start: number;
}

interface Game {
  round: number;
  secondLeg: boolean;
  home: number;
  away: number;
  /** Rückspiel, mit dem das Heimrecht getauscht wird */
  partner: number;
  slot: Slot | null;
}

function homeSlots(l: League): Slot[][] {
  const first = dayNumber(l.from!);
  const last = dayNumber(regularEnd(l)!);
  const firstWeek = weekOf(first);
  return l.teams.map(team => {
    const venue = l.venues.find(v => v.id === team.venueId);
    if (!venue) return [];
    const blocked = [...l.blocked, ...venue.blocked, ...team.blocked];
    const slots: Slot[] = [];
    for (let day = first; day <= last; day++) {
      const times = team.homeTimes.filter(t => t.weekday === weekdayOf(day));
      if (times.length === 0 || isBlocked(isoDate(day), blocked)) continue;
      for (const start of new Set(times.map(t => t.start)))
        slots.push({ day: day - first, week: weekOf(day) - firstWeek, start });
    }
    return slots;
  });
}

/** Wochen, in denen mindestens die halbe Liga ein Heimspiel austragen kann */
function usableWeeks(slots: Slot[][]): number[] {
  const teamsPerWeek = new Map<number, number>();
  for (const own of slots)
    for (const week of new Set(own.map(s => s.week)))
      teamsPerWeek.set(week, (teamsPerWeek.get(week) ?? 0) + 1);
  const all = [...teamsPerWeek].toSorted(([a], [b]) => a - b);
  const good = all.filter(([, teams]) => teams >= slots.length / 2);
  return (good.length > 0 ? good : all).map(([week]) => week);
}

export interface SeasonForecast {
  /** So viele Spieltage hat die Saison */
  rounds: number;
  /** So viele Wochen sind bespielbar */
  weeks: number;
  /** Hallen, die auch bei bester Verteilung nicht für alle Heimspiele reichen */
  fullVenues: { venueId: string; needed: number; available: number }[];
}

/** Wie viele Spiele an einem Tag höchstens nacheinander beginnen können */
function startsInRow(starts: number[], minutes: number): number {
  let count = 0;
  let end = 0;
  for (const start of starts.toSorted((a, b) => a - b))
    if (start >= end) {
      count++;
      end = start + minutes;
    }
  return count;
}

function fullVenues(l: League, slots: Slot[][]): SeasonForecast["fullVenues"] {
  const others = l.teams.length - 1;
  const homeGames = l.legs === 2 ? others : Math.floor(others / 2);
  return l.venues.flatMap(({ id, fields }) => {
    const days = new Map<number, number[]>();
    let needed = 0;
    l.teams.forEach((team, i) => {
      if (team.venueId !== id) return;
      needed += homeGames;
      for (const { day, start } of slots[i]!)
        days.set(day, [...(days.get(day) ?? []), start]);
    });
    let available = 0;
    for (const starts of days.values())
      available += startsInRow(starts, l.mode.minutes) * fields;
    return needed > available ? [{ venueId: id, needed, available }] : [];
  });
}

export function forecast(l: League): SeasonForecast {
  const rounds = roundCount(l.teams.length, l.legs);
  if (!l.from || !l.to) return { rounds, weeks: 0, fullVenues: [] };
  const slots = homeSlots(l);
  return {
    rounds,
    weeks: usableWeeks(slots).length,
    fullVenues: fullVenues(l, slots)
  };
}

/** Ob zu keinem Zeitpunkt mehr Spiele laufen, als Felder da sind */
export function fitsVenue(
  starts: readonly number[],
  minutes: number,
  fields: number
): boolean {
  return starts.every(
    at => starts.filter(s => s <= at && at < s + minutes).length <= fields
  );
}

class Season {
  readonly games: Game[];
  cost = 0;
  /** Woche, in der ein Spieltag liegen soll */
  readonly target: number[];
  private readonly blockedDays: boolean[][];
  /** Spiel eines Teams an einem Tag, -1 wenn frei */
  private readonly calendar: Int16Array[];
  private readonly venueOf: number[];
  private readonly isShared: boolean[];
  private readonly byVenueDay = new Map<number, number[]>();
  private readonly homesPerWeek = new Map<number, number>();
  private readonly teamCost: number[];
  private readonly rounds: number;

  constructor(
    private readonly l: League,
    private readonly slots: Slot[][],
    weeks: number[],
    order: number[],
    private readonly rng: Rng
  ) {
    const days = dayNumber(l.to!) - dayNumber(l.from!) + 1;
    const first = dayNumber(l.from!);
    const teams = l.teams.length;
    this.rounds = roundCount(teams, l.legs);
    this.target = Array.from(
      { length: this.rounds },
      (_, i) => weeks[Math.floor((i * weeks.length) / this.rounds)]!
    );
    const list = pairings(teams, l.legs);
    const half = list.length / 2;
    this.games = list.map(({ round, home, away }, i) => ({
      round,
      secondLeg: l.legs === 2 && i >= half,
      home: order[home]!,
      away: order[away]!,
      partner: l.legs === 1 ? -1 : i < half ? i + half : i - half,
      slot: null
    }));
    this.blockedDays = l.teams.map(team =>
      Array.from({ length: days }, (_, day) =>
        isBlocked(isoDate(first + day), team.blocked)
      )
    );
    this.calendar = l.teams.map(() => new Int16Array(days).fill(-1));
    this.venueOf = l.teams.map(team =>
      l.venues.findIndex(v => v.id === team.venueId)
    );
    this.isShared = l.venues.map(
      (_, v) => this.venueOf.filter(x => x === v).length > 1
    );
    this.teamCost = l.teams.map(() => 0);
    this.cost = this.games.length * COST.noDate;
    this.refresh(l.teams.map((_, i) => i));
    for (let i = 0; i < this.games.length; i++)
      this.update([i], () => this.placeInWeek(i, this.targetOf(i)));
  }

  targetOf = (i: number) => this.target[this.games[i]!.round]!;

  private priceOfGame(i: number): number {
    const { slot, round } = this.games[i]!;
    return slot
      ? Math.abs(slot.week - this.target[round]!) * COST.awayFromRound
      : COST.noDate;
  }

  private priceOfTeam(team: number): number {
    let price = 0;
    let previous: Game | null = null;
    let run = 0;
    let homes = 0;
    let count = 0;
    let sawSecondLeg = false;
    const calendar = this.calendar[team]!;
    for (let day = 0; day < calendar.length; day++) {
      if (calendar[day] === -1) continue;
      const game = this.games[calendar[day]!]!;
      const isHome = game.home === team;
      count++;
      if (isHome) homes++;
      if (game.secondLeg) sawSecondLeg = true;
      else if (sawSecondLeg) price += COST.legOrder;
      if (previous) {
        const before = previous.slot!;
        const gap = game.slot!.week - before.week;
        if (gap === 0) price += COST.sameWeek;
        else price += (gap - 1) ** 2 * COST.idleWeeks;
        if (day - before.day < 3) price += COST.shortRest;
        run = isHome === (previous.home === team) ? run + 1 : 1;
        if (run === 2) price += COST.twoInRow;
        else if (run > 2) price += COST.threeInRow;
      } else run = 1;
      previous = game;
    }
    if (this.l.legs === 1)
      price += Math.max(0, Math.abs(2 * homes - count) - 1) * COST.unfairHome;
    return price;
  }

  private refresh(teams: Iterable<number>) {
    for (const team of teams) {
      const price = this.priceOfTeam(team);
      this.cost += price - this.teamCost[team]!;
      this.teamCost[team] = price;
    }
  }

  private countHome(venue: number, week: number, change: 1 | -1) {
    if (!this.isShared[venue]) return;
    const key = venue * 1000 + week;
    const before = this.homesPerWeek.get(key) ?? 0;
    this.homesPerWeek.set(key, before + change);
    if (Math.min(before, before + change) > 0)
      this.cost += change * COST.sharedVenue;
  }

  private put(i: number, slot: Slot | null) {
    const game = this.games[i]!;
    const venue = this.venueOf[game.home]!;
    this.cost -= this.priceOfGame(i);
    if (game.slot) {
      const { day, week } = game.slot;
      this.calendar[game.home]![day] = -1;
      this.calendar[game.away]![day] = -1;
      const list = this.byVenueDay.get(venue * 1000 + day)!;
      list.splice(list.indexOf(i), 1);
      this.countHome(venue, week, -1);
    }
    game.slot = slot;
    if (slot) {
      this.calendar[game.home]![slot.day] = i;
      this.calendar[game.away]![slot.day] = i;
      const key = venue * 1000 + slot.day;
      const list = this.byVenueDay.get(key);
      if (list) list.push(i);
      else this.byVenueDay.set(key, [i]);
      this.countHome(venue, slot.week, 1);
    }
    this.cost += this.priceOfGame(i);
  }

  /** Die Regeln, die immer gelten. Heimzeit und Sperren stecken in den slots. */
  private isFree(i: number, slot: Slot): boolean {
    const { home, away } = this.games[i]!;
    if (this.blockedDays[away]![slot.day]) return false;
    if (this.calendar[home]![slot.day] !== -1) return false;
    if (this.calendar[away]![slot.day] !== -1) return false;
    const venue = this.venueOf[home]!;
    const others = this.byVenueDay.get(venue * 1000 + slot.day);
    if (!others?.length) return true;
    return fitsVenue(
      [...others.map(o => this.games[o]!.slot!.start), slot.start],
      this.l.mode.minutes,
      this.l.venues[venue]!.fields
    );
  }

  private pick(i: number, wanted: (slot: Slot) => boolean): boolean {
    const free = this.slots[this.games[i]!.home]!.filter(
      slot => wanted(slot) && this.isFree(i, slot)
    );
    if (free.length === 0) return false;
    this.put(i, free[Math.floor(this.rng() * free.length)]!);
    return true;
  }

  private placeInWeek(i: number, week: number) {
    if (this.games[i]!.slot) this.put(i, null);
    for (const reach of [0, 1, 2, 4])
      if (this.pick(i, slot => Math.abs(slot.week - week) <= reach)) return;
  }

  /** Führt eine Änderung aus und gibt zurück, wie sie sich zurücknehmen lässt */
  private update(ids: number[], change: () => void): () => void {
    const before = ids.map(i => ({ ...this.games[i]! }));
    const teams = new Set(before.flatMap(g => [g.home, g.away]));
    change();
    this.refresh(teams);
    return () => {
      for (const i of ids) this.put(i, null);
      ids.forEach((i, k) => {
        this.games[i]!.home = before[k]!.home;
        this.games[i]!.away = before[k]!.away;
      });
      ids.forEach((i, k) => this.put(i, before[k]!.slot));
      this.refresh(teams);
    };
  }

  private moveOne(): () => void {
    const i = Math.floor(this.rng() * this.games.length);
    return this.update([i], () => {
      const week = this.targetOf(i);
      const reach = this.games[i]!.slot ? Math.floor(this.rng() * 5) : 1000;
      const { slot } = this.games[i]!;
      this.put(i, null);
      if (!this.pick(i, s => s !== slot && Math.abs(s.week - week) <= reach))
        this.put(i, slot);
    });
  }

  private flipHome(): () => void {
    const i = Math.floor(this.rng() * this.games.length);
    const { partner } = this.games[i]!;
    const ids = partner === -1 ? [i] : [i, partner];
    return this.update(ids, () => {
      const weeks = ids.map(k => this.games[k]!.slot?.week ?? this.targetOf(k));
      for (const k of ids) this.put(k, null);
      ids.forEach((k, n) => {
        const game = this.games[k]!;
        [game.home, game.away] = [game.away, game.home];
        this.placeInWeek(k, weeks[n]!);
      });
    });
  }

  private swapRounds(): () => void {
    const size = this.rounds / this.l.legs;
    const offset = Math.floor(this.rng() * this.l.legs) * size;
    const a = offset + Math.floor(this.rng() * size);
    const b = offset + Math.floor(this.rng() * size);
    const ids = this.games.flatMap((g, i) =>
      g.round === a || g.round === b ? [i] : []
    );
    const swap = () => {
      for (const i of ids) this.cost -= this.priceOfGame(i);
      [this.target[a], this.target[b]] = [this.target[b]!, this.target[a]!];
      for (const i of ids) this.cost += this.priceOfGame(i);
    };
    const undo = this.update(ids, () => {
      for (const i of ids) this.put(i, null);
      swap();
      for (const i of ids) this.placeInWeek(i, this.targetOf(i));
    });
    return () => {
      for (const i of ids) this.put(i, null);
      swap();
      undo();
    };
  }

  /** Simuliertes Abkühlen: Anfangs darf der Plan auch schlechter werden */
  improve(steps: number): Season {
    const hot = 40;
    const cold = 0.4;
    let best = this.cost;
    let plan = this.snapshot();
    for (let step = 0; step < steps; step++) {
      const heat = hot * (cold / hot) ** (step / steps);
      const before = this.cost;
      const kind = this.rng();
      const undo =
        kind < 0.68
          ? this.moveOne()
          : kind < 0.98
            ? this.flipHome()
            : this.swapRounds();
      const worse = this.cost - before;
      if (worse > 0 && this.rng() >= Math.exp(-worse / heat)) undo();
      else if (this.cost < best) {
        best = this.cost;
        plan = this.snapshot();
      }
    }
    this.restore(plan);
    this.cost = best;
    return this;
  }

  private snapshot = () => ({
    games: this.games.map(g => ({ ...g })),
    target: [...this.target]
  });

  private restore(plan: ReturnType<Season["snapshot"]>) {
    this.games.splice(0, this.games.length, ...plan.games);
    this.target.splice(0, this.target.length, ...plan.target);
  }

  result(): Pick<League, "fixtures" | "appointments"> {
    const first = dayNumber(this.l.from!);
    // Nach einem Tausch zählen die Spieltage wieder in der Reihenfolge der Wochen
    const order = this.target
      .map((week, round) => ({ week, round }))
      .toSorted((a, b) => a.week - b.week || a.round - b.round)
      .map(({ round }) => round);
    const appointments: Record<string, Appointment> = {};
    const fixtures: Fixture[] = this.games
      .map(game => ({ ...game, round: order.indexOf(game.round) + 1 }))
      .toSorted(
        (a, b) =>
          a.round - b.round ||
          (a.slot?.day ?? Infinity) - (b.slot?.day ?? Infinity) ||
          (a.slot?.start ?? 0) - (b.slot?.start ?? 0) ||
          a.home - b.home
      )
      .map(({ round, home, away, slot }, i) => {
        const id = `s${i + 1}`;
        if (slot)
          appointments[id] = {
            date: isoDate(first + slot.day),
            start: slot.start
          };
        return {
          id,
          number: i + 1,
          round,
          home: this.l.teams[home]!.id,
          away: this.l.teams[away]!.id
        };
      });
    return { fixtures, appointments };
  }
}

export interface PlanOptions {
  /** Zufällige Startpläne, von denen der beste verbessert wird */
  starts?: number;
  steps?: number;
}

/** Erstellt Spieltage und Termine neu. Vorher leagueIssues() prüfen. */
export function planSeason(
  l: League,
  rng: Rng,
  { starts = 30, steps = 150_000 }: PlanOptions = {}
): void {
  l.moved = {};
  const slots = homeSlots(l);
  const weeks = usableWeeks(slots);
  const order = l.teams.map((_, i) => i);
  let best: Season | null = null;
  if (weeks.length > 0)
    for (let i = 0; i < starts; i++) {
      const season = new Season(l, slots, weeks, shuffle(order, rng), rng);
      if (!best || season.cost < best.cost) best = season;
    }
  Object.assign(
    l,
    best?.improve(steps).result() ?? {
      fixtures: pairings(l.teams.length, l.legs).map((p, i) => ({
        id: `s${i + 1}`,
        number: i + 1,
        round: p.round + 1,
        home: l.teams[p.home]!.id,
        away: l.teams[p.away]!.id
      })),
      appointments: {}
    }
  );
}
