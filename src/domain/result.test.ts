import { describe, expect, it } from "vitest";

import { checkResult, maxSets, winnerSide } from "./result";
import type { SetScore } from "./types";
import { defaultMode } from "./sports";

const timed = defaultMode("volleyball", "timed");
const fixed = defaultMode("volleyball", "fixed");
const bestOf = defaultMode("volleyball", "bestOf");
const ok = { errors: [], hints: [] };

describe("Sätze auf Zeit", () => {
  it("erlaubt jeden Spielstand, auch Gleichstand", () => {
    expect(
      checkResult(
        [
          [18, 18],
          [21, 9]
        ],
        timed,
        false
      )
    ).toEqual(ok);
  });
  it("verlangt alle Sätze", () => {
    expect(checkResult([[18, 18]], timed, false).errors).toEqual([
      "incomplete"
    ]);
  });
  it("lässt einen Entscheidungsball zu, aber keinen Gleichstand", () => {
    const tied: SetScore[] = [
      [20, 15],
      [15, 20]
    ];
    expect(checkResult(tied, timed, true).errors).toEqual(["needsDecider"]);
    expect(checkResult([...tied, [1, 0]], timed, true)).toEqual(ok);
    expect(checkResult([...tied, [3, 3]], timed, true).errors).toEqual([
      "deciderTied"
    ]);
    expect(checkResult([...tied, [1, 0]], timed, false).errors).toEqual([
      "tooManySets"
    ]);
  });
});

describe("Feste Sätze", () => {
  it("lehnt unentschiedene Sätze ab", () => {
    expect(
      checkResult(
        [
          [25, 25],
          [25, 9]
        ],
        fixed,
        false
      ).errors
    ).toEqual(["setTied"]);
  });
  it("erlaubt 1:1 in der Gruppe und verlangt in der K.-o.-Runde eine Entscheidung", () => {
    const sets: SetScore[] = [
      [25, 20],
      [23, 25]
    ];
    expect(checkResult(sets, fixed, false)).toEqual(ok);
    expect(checkResult(sets, fixed, true).errors).toEqual(["needsDecider"]);
    expect(checkResult([...sets, [15, 13]], fixed, true)).toEqual(ok);
  });
  it("lehnt einen Entscheidungssatz nach 2:0 ab", () => {
    expect(
      checkResult(
        [
          [25, 20],
          [25, 20],
          [15, 3]
        ],
        fixed,
        true
      ).errors
    ).toEqual(["playedOn"]);
  });
  it.each([
    [[25, 23], false],
    [[27, 25], false],
    [[25, 24], true],
    [[28, 25], true],
    [[21, 10], true]
  ] as [SetScore, boolean][])("Satz %j auffällig: %s", (set, unusual) => {
    const { errors, hints } = checkResult([set, [25, 10]], fixed, false);
    expect(errors).toEqual([]);
    expect(hints).toEqual(unusual ? ["unusualScore"] : []);
  });
});

describe("Gewinnsätze", () => {
  it("nimmt 2:0 und 2:1 an", () => {
    expect(
      checkResult(
        [
          [25, 20],
          [25, 20]
        ],
        bestOf,
        true
      )
    ).toEqual(ok);
    expect(
      checkResult(
        [
          [25, 20],
          [20, 25],
          [15, 12]
        ],
        bestOf,
        false
      )
    ).toEqual(ok);
  });
  it("erkennt fehlende und überzählige Sätze", () => {
    expect(checkResult([], bestOf, false).errors).toEqual(["incomplete"]);
    expect(
      checkResult(
        [
          [25, 20],
          [20, 25]
        ],
        bestOf,
        false
      ).errors
    ).toEqual(["noWinnerYet"]);
    expect(
      checkResult(
        [
          [25, 20],
          [25, 20],
          [15, 12]
        ],
        bestOf,
        false
      ).errors
    ).toEqual(["playedOn"]);
  });
});

it("lehnt negative und krumme Zahlen ab", () => {
  for (const n of [-1, 1.5, Number.NaN])
    expect(
      checkResult(
        [
          [n, 25],
          [25, 3]
        ],
        fixed,
        false
      ).errors
    ).toEqual(["invalidNumber"]);
});

it("kennt die Höchstzahl der Sätze und den Sieger", () => {
  expect(maxSets(bestOf, false)).toBe(3);
  expect(maxSets(fixed, false)).toBe(2);
  expect(maxSets(fixed, true)).toBe(3);
  expect(
    winnerSide([
      [25, 1],
      [1, 25]
    ])
  ).toBeNull();
  expect(winnerSide([[1, 25]])).toBe(1);
});
