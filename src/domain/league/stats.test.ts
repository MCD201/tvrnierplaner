import { describe, expect, it } from "vitest";

import { SPORTS, type SetScore } from "../types";
import { pairings } from "./fixtures";
import { applyLeagueSport, createLeague } from "./presets";
import {
  attackStats,
  courseStats,
  crossStats,
  formStats,
  hasStats,
  recordStats,
  sideStats,
  spreadStats,
  strengthStats
} from "./stats";
import { estimateStrength } from "./strength";
import type { League } from "./types";
import { leagueTable } from "./view";

function league(teams: number, sport: "football" | "volleyball"): League {
  const l = createLeague("Liga", "l", "2027-01-01T00:00:00.000Z", sport);
  for (let i = 0; i < teams; i++)
    l.teams.push({
      id: `t${i}`,
      name: `Team ${i}`,
      venueId: null,
      homeTimes: [],
      blocked: []
    });
  l.fixtures = pairings(teams, 2).map((p, i) => ({
    id: `s${i + 1}`,
    number: i + 1,
    round: p.round + 1,
    home: `t${p.home}`,
    away: `t${p.away}`
  }));
  return l;
}
function play(l: League, home: string, away: string, ...sets: SetScore[]) {
  const f = l.fixtures!.find(x => x.home === home && x.away === away)!;
  l.results[f.id] = { sets, teamIds: [home, away], enteredAt: null };
  return f;
}
const of = <T extends { teamId: string }>(rows: T[], id: string) =>
  rows.find(r => r.teamId === id)!;

describe("Statistiken der Liga", () => {
  it("braucht ein gespieltes Spiel", () => {
    const l = league(4, "football");
    expect(hasStats(l)).toBe(false);
    l.forfeits.s1 = l.fixtures![0]!.home;
    expect(hasStats(l)).toBe(false);
    play(l, "t0", "t1", [1, 0]);
    expect(hasStats(l)).toBe(true);
  });

  it("ordnet die Form nach dem Termin, nicht nach dem Spieltag", () => {
    const l = league(4, "football");
    const games = [
      play(l, "t0", "t1", [1, 0]),
      play(l, "t2", "t0", [0, 2]),
      play(l, "t0", "t3", [1, 1]),
      play(l, "t1", "t0", [3, 0])
    ];
    // Rückwärts angesetzt
    games.forEach((f, i) => {
      l.appointments[f.id] = { date: `2027-09-0${9 - i}`, start: 600 };
    });
    const row = of(formStats(l), "t0");
    expect(row.last.map(g => g.outcome)).toEqual([
      "loss",
      "draw",
      "win",
      "win"
    ]);
    expect(row.current).toEqual({ outcome: "win", length: 2 });
    expect(row.longestWin).toBe(2);
  });

  it("zeigt höchstens fünf Spiele und zählt kampflose Siege mit", () => {
    const l = league(5, "football");
    for (const other of ["t1", "t2", "t3", "t4"]) {
      play(l, "t0", other, [1, 0]);
      play(l, other, "t0", [0, 1]);
    }
    const f = l.fixtures!.find(x => x.home === "t0" && x.away === "t1")!;
    l.forfeits[f.id] = "t0";
    const row = of(formStats(l), "t0");
    expect(row.last).toHaveLength(5);
    expect(row.current?.length).toBe(8);
    expect(row.longestWin).toBe(8);
  });

  it("trennt Heim und auswärts", () => {
    const l = league(4, "football");
    play(l, "t0", "t1", [1, 0]);
    play(l, "t0", "t2", [0, 0]);
    play(l, "t3", "t0", [2, 0]);
    const { home, away } = of(sideStats(l), "t0");
    expect(home).toEqual({ games: 2, winRate: 0.5, points: 2 });
    expect(away).toEqual({ games: 1, winRate: 0, points: 0 });
    expect(of(sideStats(l), "t1").home.winRate).toBeNull();
  });

  it("rechnet Tore je Spiel ohne Entscheidung und ohne kampflose Spiele", () => {
    const l = league(4, "football");
    play(l, "t0", "t1", [2, 2], [5, 4]);
    play(l, "t0", "t2", [4, 1]);
    l.forfeits[l.fixtures!.find(x => x.home === "t0" && x.away === "t3")!.id] =
      "t0";
    expect(of(attackStats(l), "t0")).toMatchObject({
      scored: 3,
      conceded: 1.5,
      scoredRank: 1
    });
    expect(of(attackStats(l), "t3")).toMatchObject({
      scored: null,
      scoredRank: null
    });
  });

  it("rechnet Bälle je Satz", () => {
    const l = league(4, "volleyball");
    play(l, "t0", "t1", [25, 20], [25, 10], [20, 25], [25, 15]);
    expect(of(attackStats(l), "t0")).toMatchObject({
      scored: 23.75,
      conceded: 17.5
    });
  });

  it("nennt Stärke und Restprogramm", () => {
    const l = league(4, "volleyball");
    const win: SetScore[] = [
      [25, 9],
      [25, 9],
      [25, 9]
    ];
    play(l, "t0", "t1", ...win);
    play(l, "t0", "t2", ...win);
    play(l, "t0", "t3", ...win);
    const rows = strengthStats(l);
    const first = of(rows, "t0");
    expect(first.rating).toBeGreaterThan(0.6);
    expect(first.rating).toBeLessThan(1);
    expect([first.openHome, first.openAway]).toEqual([0, 3]);
    // Wer noch gegen t0 spielt, hat die schwereren Gegner
    expect(of(rows, "t1").opponents).toBeGreaterThan(first.opponents!);
    l.withdrawals.t3 = "void";
    expect(strengthStats(l).map(r => r.teamId)).not.toContain("t3");
    expect(of(strengthStats(l), "t0").openAway).toBe(2);
  });

  it("gibt ohne Unterschied jedem Team eine Stärke von 50 %", () => {
    for (const sport of SPORTS) {
      const l = league(4, "football");
      applyLeagueSport(l, sport);
      for (const { id } of l.teams)
        expect(estimateStrength(l).rating(id)).toBeCloseTo(0.5);
    }
  });

  it("endet beim Verlauf mit der aktuellen Tabelle", () => {
    const l = league(6, "football");
    for (const f of l.fixtures!.filter(x => x.round <= 4))
      play(l, f.home, f.away, f.home < f.away ? [2, 0] : [0, 2]);
    l.withdrawals.t1 = "lost";
    const { rounds, teams } = courseStats(l);
    expect(rounds).toEqual([1, 2, 3, 4]);
    for (const { rank, teamId } of leagueTable(l).rows)
      expect(of(teams, teamId).ranks.at(-1)).toBe(rank);
    for (const i of rounds.keys())
      expect(teams.map(x => x.lines[i]).toSorted((a, b) => a! - b!)).toEqual([
        1, 2, 3, 4, 5, 6
      ]);
  });

  it("findet in der Kreuztabelle beide Richtungen", () => {
    const { teamIds, fixtureOf } = crossStats(league(4, "football"));
    expect(teamIds).toHaveLength(4);
    expect(fixtureOf("t0", "t1")).toMatchObject({ home: "t0", away: "t1" });
    expect(fixtureOf("t1", "t0")).toMatchObject({ home: "t1", away: "t0" });
    expect(fixtureOf("t0", "t0")).toBeUndefined();
  });

  it("findet Rekorde bei Toren", () => {
    const l = league(4, "football");
    const high = play(l, "t0", "t1", [5, 0]);
    const close = [play(l, "t2", "t3", [1, 0]), play(l, "t1", "t2", [3, 4])];
    const most = play(l, "t3", "t0", [4, 4]);
    const records = recordStats(l);
    expect(records.map(r => r.kind)).toEqual(["highest", "closest", "most"]);
    expect(records[0]!.fixtures).toEqual([high]);
    expect(new Set(records[1]!.fixtures)).toEqual(new Set(close));
    expect(records[2]).toMatchObject({ fixtures: [most], total: 8 });
  });

  it("findet Rekorde bei Sätzen und übergeht kampflose Spiele", () => {
    const l = league(4, "volleyball");
    const high = play(l, "t0", "t1", [25, 9], [25, 9], [25, 9]);
    play(l, "t0", "t2", [25, 20], [25, 20], [25, 20]);
    const close = play(
      l,
      "t2",
      "t3",
      ...([
        [25, 23],
        [23, 25],
        [25, 23],
        [23, 25],
        [15, 13]
      ] as SetScore[])
    );
    l.forfeits[l.fixtures!.find(x => x.home === "t3" && x.away === "t0")!.id] =
      "t0";
    expect(recordStats(l).map(r => r.fixtures)).toEqual([
      [high],
      [close],
      [close]
    ]);
  });

  it("zählt die Verteilung der Ergebnisse", () => {
    const l = league(4, "volleyball");
    play(l, "t0", "t1", [25, 9], [25, 9], [25, 9]);
    play(l, "t2", "t3", [25, 9], [9, 25], [9, 25], [9, 25]);
    l.forfeits[l.fixtures!.find(x => x.home === "t3" && x.away === "t0")!.id] =
      "t0";
    expect(spreadStats(l)).toEqual({
      total: 2,
      forfeits: 1,
      home: 1,
      draw: 0,
      away: 1,
      scores: [
        { score: "3:0", count: 1 },
        { score: "3:1", count: 1 },
        { score: "3:2", count: 0 }
      ]
    });
    const g = league(4, "football");
    play(g, "t0", "t1", [2, 2]);
    expect(spreadStats(g)).toMatchObject({ draw: 1, scores: [] });
  });
});
