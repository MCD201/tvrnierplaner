import { describe, expect, it } from "vitest";

import { computeTable, lotKey, matchPoints } from "./table";
import type { Criterion, MatchResult, SetScore } from "./types";
import { defaultMode, defaultTableRules } from "./sports";

const rules = defaultTableRules("volleyball");
const result = (a: string, b: string, ...sets: SetScore[]): MatchResult => ({
  teamIds: [a, b],
  sets,
  enteredAt: null
});
const table = (
  teams: string[],
  results: MatchResult[],
  order: Criterion[] = rules.order,
  lots = {}
) =>
  computeTable(
    teams,
    results,
    defaultMode("volleyball", "fixed"),
    { ...rules, order },
    lots
  );

describe("matchPoints", () => {
  it("zählt bei festen Sätzen und auf Zeit jeden Satz", () => {
    expect(
      matchPoints(
        [
          [18, 18],
          [20, 11]
        ],
        defaultMode("volleyball", "timed"),
        rules
      )
    ).toEqual([1.5, 0.5]);
  });
  it("vergibt bei Gewinnsätzen 3/0 und 2/1", () => {
    const mode = defaultMode("volleyball", "bestOf");
    const clear: SetScore[] = [
      [25, 1],
      [25, 1]
    ];
    const narrow: SetScore[] = [
      [25, 1],
      [1, 25],
      [10, 15]
    ];
    expect(matchPoints(clear, mode, rules)).toEqual([3, 0]);
    expect(matchPoints(narrow, mode, rules)).toEqual([1, 2]);
  });
});

describe("computeTable", () => {
  it("zählt Spiele, Sätze und Bälle", () => {
    const { rows, ties } = table(
      ["a", "b", "c"],
      [
        result("a", "b", [25, 20], [25, 15]),
        result("b", "c", [25, 20], [20, 25]),
        result("c", "a", [10, 25], [25, 23])
      ]
    );
    expect(ties).toEqual([]);
    expect(rows.map(r => [r.teamId, r.rank, r.points])).toEqual([
      ["a", 1, 3],
      ["c", 2, 2],
      ["b", 3, 1]
    ]);
    expect(rows[0]).toMatchObject({
      played: 2,
      wins: 1,
      draws: 1,
      losses: 0,
      setsWon: 3,
      setsLost: 1,
      ballsWon: 98,
      ballsLost: 70
    });
  });

  it("wertet bei Punktgleichheit die Balldifferenz", () => {
    const { rows } = table(["a", "b"], [result("a", "b", [25, 20], [10, 25])]);
    expect(rows.map(r => r.teamId)).toEqual(["b", "a"]);
  });

  it("vergleicht direkt nur unter den Gleichplatzierten", () => {
    // a und b haben je einen Sieg, b hat gegen a verloren
    const results = [
      result("a", "b", [25, 23], [25, 23]),
      result("b", "c", [25, 1], [25, 1]),
      result("c", "a", [25, 1], [25, 1])
    ];
    const direct = table(["a", "b", "d"], results.slice(0, 1), ["headToHead"]);
    expect(direct.rows[0]!.teamId).toBe("a");
    // Dreierkreis: alle gewinnen einmal, Bälle im direkten Vergleich entscheiden
    const circle = table(["a", "b", "c"], results, ["points", "headToHead"]);
    expect(circle.rows.map(r => r.teamId)).toEqual(["b", "c", "a"]);
  });

  it("meldet echten Gleichstand und übernimmt das Los", () => {
    const results = [result("a", "b", [25, 20], [20, 25])];
    const open = table(["a", "b"], results);
    expect(open.ties).toEqual([["a", "b"]]);
    expect(open.rows.map(r => r.rank)).toEqual([1, 1]);

    const lots = { [lotKey(["b", "a"])]: ["b", "a"] };
    const drawnLot = table(["a", "b"], results, rules.order, lots);
    expect(drawnLot.ties).toEqual([]);
    expect(drawnLot.lotted).toEqual([["b", "a"]]);
    expect(drawnLot.rows.map(r => [r.teamId, r.rank])).toEqual([
      ["b", 1],
      ["a", 2]
    ]);
  });

  it("rechnet Quotienten auch ohne Gegenwert", () => {
    const { rows } = table(
      ["a", "b", "c"],
      [result("a", "b", [25, 0], [25, 0])],
      ["setRatio"]
    );
    expect(rows[0]!.teamId).toBe("a");
  });
});
