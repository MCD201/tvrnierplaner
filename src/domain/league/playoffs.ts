import { winnerSide } from "../result";
import { matchPoints } from "../table";
import { dayNumber, isBlocked, isoDate } from "./dates";
import { needsDate, statusOf } from "./status";
import type { Fixture, League, PlayoffFormat } from "./types";

/**
 * Play-offs. Gespeichert sind nur Einstellungen, Setzliste und Ergebnisse.
 * Paarungen und Spiele werden daraus berechnet.
 */

export interface PlayoffGame extends Fixture {
  playoff: NonNullable<Fixture["playoff"]>;
}

export interface Duel {
  /** p{Runde}.{Duell}, beides ab 0 */
  id: string;
  /** Das besser platzierte Team zuerst. null: steht noch nicht fest */
  teams: [string | null, string | null];
  format: PlayoffFormat;
  /** Leer, solange ein Team fehlt */
  games: PlayoffGame[];
  /** Siege der Serie oder Summe aus Hin- und Rückspiel */
  score: [number, number];
  /** Hin- und Rückspiel sind gespielt und enden insgesamt gleich */
  isTied: boolean;
  winner: string | null;
}

/** Setzplätze in der Reihenfolge des Turnierbaums */
const BRACKET = {
  2: [1, 2],
  4: [1, 4, 2, 3],
  8: [1, 8, 4, 5, 2, 7, 3, 6]
} as const;

export const firstPairs = (size: 2 | 4 | 8): [number, number][] =>
  Array.from({ length: size / 2 }, (_, i) => [
    BRACKET[size][i * 2]!,
    BRACKET[size][i * 2 + 1]!
  ]);

const GAMES: Record<PlayoffFormat, number> = {
  single: 1,
  twoLegs: 2,
  bestOf3: 3,
  bestOf5: 5
};
/** So viele Siege entscheiden eine Serie */
export const winsNeeded = (format: PlayoffFormat): number =>
  Math.ceil(GAMES[format] / 2);

/** Beim Hinspiel hat das schlechter platzierte Team Heimrecht, sonst im Wechsel das bessere zuerst */
const betterIsHome = (format: PlayoffFormat, game: number): boolean =>
  format === "twoLegs" ? game === 1 : game % 2 === 0;

/** Siege, Tore oder Tabellenpunkte aus Sicht der Teams des Duells */
function scoreOf(
  l: League,
  format: PlayoffFormat,
  games: PlayoffGame[],
  a: string
) {
  const total: [number, number] = [0, 0];
  let played = 0;
  for (const game of games) {
    const { result } = statusOf(l, game);
    if (!result) continue;
    played++;
    const first = result.teamIds[0] === a ? 0 : 1;
    let values: [number, number];
    if (format !== "twoLegs") {
      const winner = winnerSide(result.sets);
      values = [winner === 0 ? 1 : 0, winner === 1 ? 1 : 0];
    } else if (l.mode.kind === "goals") values = result.sets[0]!;
    else values = matchPoints(result.sets, l.mode, l.tableRules);
    total[0] += values[first];
    total[1] += values[first === 0 ? 1 : 0];
  }
  return { total, played };
}

function createDuel(
  l: League,
  id: string,
  round: number,
  format: PlayoffFormat,
  pair: [string | null, string | null],
  firstNumber: number
): Duel {
  const seeds = l.playoffs!.seeds!;
  const [a, b] = pair;
  if (!a || !b)
    return {
      id,
      teams: pair,
      format,
      games: [],
      score: [0, 0],
      isTied: false,
      winner: null
    };
  const teams: [string, string] =
    seeds.indexOf(a) < seeds.indexOf(b) ? [a, b] : [b, a];
  const games: PlayoffGame[] = Array.from({ length: GAMES[format] }, (_, i) => {
    const [home, away] = betterIsHome(format, i) ? teams : [teams[1], teams[0]];
    return {
      id: `${id}.${i}`,
      number: firstNumber + i,
      round,
      home,
      away,
      playoff: {
        duelId: id,
        game: i + 1,
        format,
        conditional: format !== "twoLegs" && i >= winsNeeded(format),
        cancelled: false
      }
    };
  });

  const { total, played } = scoreOf(l, format, games, teams[0]);
  let winner: string | null = null;
  let isTied = false;
  if (format === "twoLegs") {
    if (played === 2) {
      isTied = total[0] === total[1];
      const [x, y] = isTied ? (l.playoffs!.deciders[id] ?? [0, 0]) : total;
      if (x !== y) winner = x > y ? teams[0] : teams[1];
    }
  } else {
    const side = total.findIndex(wins => wins >= winsNeeded(format));
    if (side !== -1) winner = teams[side]!;
  }
  // Zieht sich ein Team zurück, kommt das andere weiter. Sind es beide, zählt
  // die bessere Platzierung, damit der Gegner der nächsten Runde feststeht.
  if (!winner && teams.some(team => l.withdrawals[team]))
    winner = teams.find(team => !l.withdrawals[team]) ?? teams[0];
  if (winner)
    for (const game of games)
      game.playoff.cancelled = statusOf(l, game).kind === "open";
  return { id, teams, format, games, score: total, isTied, winner };
}

/** Alle Runden, die letzte ist das Finale. Leer, bevor die Play-offs beginnen. */
export function playoffRounds(l: League): Duel[][] {
  const { playoffs } = l;
  if (!playoffs?.seeds) return [];
  const { seeds, size, formats } = playoffs;
  const firstRound = Math.max(0, ...(l.fixtures ?? []).map(f => f.round)) + 1;
  let number = (l.fixtures ?? []).length + 1;
  let pairs: [string | null, string | null][] = firstPairs(size).map(
    ([a, b]) => [seeds[a - 1]!, seeds[b - 1]!]
  );
  return formats.map((format, r) => {
    const duels = pairs.map((pair, d) => {
      const duel = createDuel(
        l,
        `p${r}.${d}`,
        firstRound + r,
        format,
        pair,
        number
      );
      number += GAMES[format];
      return duel;
    });
    pairs = Array.from({ length: duels.length / 2 }, (_, i) => [
      duels[i * 2]!.winner,
      duels[i * 2 + 1]!.winner
    ]);
    return duels;
  });
}

export const playoffGames = (l: League): PlayoffGame[] =>
  playoffRounds(l)
    .flat()
    .flatMap(duel => duel.games);

/** Spiele der Hauptrunde und der Play-offs */
export const allFixtures = (l: League): Fixture[] =>
  l.playoffs?.seeds
    ? [...(l.fixtures ?? []), ...playoffGames(l)]
    : (l.fixtures ?? []);

export const champion = (l: League): string | null =>
  playoffRounds(l).at(-1)?.[0]?.winner ?? null;

/** Erster Tag nach dem letzten Termin der Hauptrunde, frühestens `earliest` */
export const firstPlayoffDay = (l: League, earliest: string): string =>
  (l.fixtures ?? []).reduce((day, f) => {
    const at = l.appointments[f.id];
    if (!at || !needsDate(l, f)) return day;
    const next = isoDate(dayNumber(at.date) + 1);
    return next > day ? next : day;
  }, earliest);

/** Ob ein Spiel nicht unentschieden enden darf */
export const mustDecide = (l: League, fixture: Fixture): boolean =>
  l.mode.kind === "goals" &&
  (fixture.playoff ? fixture.playoff.format !== "twoLegs" : !l.mode.draws);

/** Wochen, die für die Play-offs am Saisonende frei bleiben */
export const reservedWeeks = (l: League): number =>
  (l.playoffs?.formats ?? []).reduce((sum, f) => sum + GAMES[f], 0);

/** Letzter Tag der Hauptrunde. Ganz spielfreie Wochen zählen nicht als frei gehalten. */
export function regularEnd(l: League): string | null {
  if (!l.to || !l.from) return l.to;
  let day = dayNumber(l.to);
  const first = dayNumber(l.from);
  for (let left = reservedWeeks(l); left > 0 && day >= first; day -= 7) {
    const week = Array.from({ length: 7 }, (_, i) => isoDate(day - i));
    if (week.some(date => !isBlocked(date, l.blocked))) left--;
  }
  return isoDate(day);
}
