import { describe, expect, it } from "vitest";

import { seedPositions } from "./bracket";
import {
  assignGroups,
  checkFormat,
  checkTeams,
  createDraw,
  drawOrder,
  roundRobin,
  swapTeams
} from "./draw";
import { drawn, fixedRng, makeTeams, playAll } from "./testing";
import type { KnockoutMatch, Slot, Tournament } from "./types";
import { createView } from "./view";

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const label = (slot: Slot) =>
  slot.kind === "rank" ? `${slot.rank}${slot.groupId}` : slot.kind;

const knockout = (t: Tournament) =>
  t.draw!.matches.filter((m): m is KnockoutMatch => m.phase === "knockout");

/** Prüft, dass jeder Platz genau einmal und an ein anderes Team vergeben wird */
function expectCompletePlacings(t: Tournament) {
  const { placings, conflicts } = createView(t);
  expect(conflicts).toEqual([]);
  expect(new Set(placings.map(p => p.teamId)).size).toBe(t.teams.length);
  expect(placings.every(p => p.teamId !== null)).toBe(true);
  let next = 1;
  while (next <= t.teams.length) {
    const shared = placings.filter(p => p.from === next);
    expect(shared.length).toBeGreaterThan(0);
    expect(shared.every(p => p.to === next + shared.length - 1)).toBe(true);
    next += shared.length;
  }
}

describe("roundRobin", () => {
  it.each(range(2, 17))("%i Teams: jede Paarung genau einmal", n => {
    const rounds = roundRobin(range(1, n));
    const pairs = rounds.flat().map(p => p.toSorted((a, b) => a - b).join());
    expect(new Set(pairs).size).toBe((n * (n - 1)) / 2);
    expect(pairs).toHaveLength((n * (n - 1)) / 2);
    for (const round of rounds)
      expect(new Set(round.flat()).size).toBe(round.length * 2);
  });
});

describe("Auslosung", () => {
  it("verteilt Gesetzte im Schlangensystem", () => {
    const order = drawOrder(makeTeams(8), fixedRng());
    expect(assignGroups(order, 4).map(g => g.teamIds)).toEqual([
      ["t1", "t8"],
      ["t2", "t7"],
      ["t3", "t6"],
      ["t4", "t5"]
    ]);
  });

  it("macht bei ungleicher Teilung die vorderen Gruppen größer", () => {
    for (const n of range(9, 30)) {
      const sizes = assignGroups(range(1, n).map(String), 4).map(
        g => g.teamIds.length
      );
      expect(sizes).toEqual(sizes.toSorted((a, b) => b - a));
      expect(sizes[0]! - sizes[3]!).toBeLessThanOrEqual(1);
    }
  });

  it("setzt Gesetzte nach vorn und lost den Rest", () => {
    const teams = makeTeams(6, false);
    teams[4]!.seed = 1;
    teams[2]!.seed = 7;
    const order = drawOrder(teams, fixedRng());
    expect(order.slice(0, 2)).toEqual(["t5", "t3"]);
    expect(new Set(order)).toEqual(new Set(teams.map(t => t.id)));
    expect(order).toHaveLength(teams.length);
    expect(order).not.toEqual(drawOrder(teams, fixedRng(99)));
  });

  it("erzeugt mit Rückrunde jede Paarung in beiden Richtungen", () => {
    const { matches } = drawn(4, { kind: "roundRobin", legs: 2 }).draw!;
    const pairs = matches.map(m =>
      m.slots.map(s => (s.kind === "team" ? s.teamId : "?")).join()
    );
    expect(new Set(pairs).size).toBe(12);
  });

  it("vergibt eindeutige IDs und fortlaufende Nummern", () => {
    const { matches } = drawn(16, {}).draw!;
    expect(new Set(matches.map(m => m.id)).size).toBe(matches.length);
    expect(matches.map(m => m.number)).toEqual(range(1, matches.length));
    expect(matches.at(-1)).toMatchObject({ bestPlace: 1, size: 2 });
  });

  it("tauscht zwei Teams überall", () => {
    const { draw } = drawn(8, { groupCount: 2 });
    const swapped = swapTeams(draw!, "t1", "t2");
    expect(swapped.groups[0]!.teamIds[0]).toBe("t2");
    expect(swapped.groups[1]!.teamIds[0]).toBe("t1");
    expect(swapTeams(swapped, "t1", "t2")).toEqual(draw);
  });
});

describe("checkFormat", () => {
  const format = drawn(16, {}).format;
  it("meldet unpassende Einstellungen", () => {
    expect(checkFormat(format, 16)).toEqual([]);
    expect(checkFormat(format, 1)).toEqual(["tooFewTeams"]);
    expect(checkFormat(format, 65)).toEqual(["tooManyTeams"]);
    expect(checkFormat(format, 7)).toEqual(["tooManyGroups"]);
    expect(checkFormat({ ...format, qualifiers: 4 }, 15)).toEqual([
      "tooManyQualifiers"
    ]);
    expect(() => createDraw(makeTeams(1), format, fixedRng())).toThrow();
  });
});

describe("checkTeams", () => {
  it("findet leere und doppelte Angaben", () => {
    const teams = makeTeams(3);
    expect(checkTeams(teams)).toEqual([]);
    teams[0]!.name = " team 2 ";
    teams[2]!.name = "";
    teams[2]!.seed = 1;
    expect(checkTeams(teams)).toEqual([
      "emptyName",
      "duplicateName",
      "duplicateSeed"
    ]);
  });
});

describe("Anzahl der Spiele laut Konzept, 16 Teams", () => {
  it.each([
    ["reines K.-o. mit Platz 3", { kind: "knockout", placement: "third" }, 16],
    ["Viertelfinale bis Finale", { placement: "third" }, 32],
    ["alle Plätze", { placement: "all" }, 48],
    [
      "zwei Achtergruppen",
      { groupCount: 2, qualifiers: 2, placement: "third" },
      60
    ],
    ["jeder gegen jeden", { kind: "roundRobin" }, 120]
  ] as const)("%s", (_, format, count) => {
    expect(drawn(16, format).draw!.matches).toHaveLength(count);
  });
});

describe("Turnierbaum", () => {
  it("setzt die Stärksten auseinander", () => {
    expect(seedPositions(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it("gibt Freilose an die Topgesetzten", () => {
    const first = knockout(drawn(6, { kind: "knockout" })).filter(
      m => m.round === 1
    );
    const playing = first.flatMap(m =>
      m.slots.map(s => (s.kind === "team" ? s.teamId : ""))
    );
    expect(new Set(playing)).toEqual(new Set(["t3", "t4", "t5", "t6"]));
  });

  it("trennt Teams aus derselben Gruppe bis zum Finale", () => {
    const first = knockout(drawn(16, {})).filter(
      m => m.round === 1 && m.bestPlace === 1
    );
    const halves = [first.slice(0, 2), first.slice(2)].map(half =>
      half.flatMap(m => m.slots.map(label))
    );
    for (const half of halves)
      expect(new Set(half.map(s => s.at(-1))).size).toBe(4);
    for (const m of first)
      expect(new Set(m.slots.map(s => label(s)[0]))).toEqual(
        new Set(["1", "2"])
      );
  });

  it("vermeidet Gruppenduelle in der ersten K.-o.-Runde", () => {
    for (const groupCount of range(2, 8))
      for (const qualifiers of range(1, 4))
        for (const n of range(groupCount * qualifiers, groupCount * 5)) {
          if (n < groupCount * 2) continue;
          const t = drawn(n, { groupCount, qualifiers });
          for (const m of knockout(t).filter(k => k.round === 1)) {
            const [a, b] = m.slots.map(s =>
              s.kind === "rank" ? s.groupId : null
            );
            if (a && b && m.bestPlace === 1)
              expect(a, `${n}/${groupCount}/${qualifiers}`).not.toBe(b);
          }
        }
  });
});

describe("Endplatzierung", () => {
  const placements = ["none", "third", "all"] as const;

  it.each(range(2, 64))("reines K.-o. mit %i Teams", n => {
    for (const placement of placements) {
      const t = drawn(n, { kind: "knockout", placement });
      playAll(t);
      expectCompletePlacings(t);
      const view = createView(t);
      expect(view.placings[0]!.teamId).toBe("t1");
      if (n > 1) expect(view.placings[1]!.teamId).toBe("t2");
      if (placement === "all")
        expect(view.placings.map(p => p.from)).toEqual(range(1, n));
    }
  });

  it.each(range(4, 24))("Gruppen und K.-o. mit %i Teams", n => {
    for (const groupCount of range(2, Math.floor(n / 2)))
      for (const qualifiers of range(1, Math.floor(n / groupCount)))
        for (const placement of placements) {
          const t = drawn(n, { groupCount, qualifiers, placement });
          playAll(t);
          expectCompletePlacings(t);
          expect(createView(t).placings[0]!.teamId).toBe("t1");
          if (placement === "all")
            expect(t.draw!.placings.map(p => p.from)).toEqual(range(1, n));
        }
  });

  it("jeder gegen jeden", () => {
    const t = drawn(7, { kind: "roundRobin" });
    playAll(t);
    expect(createView(t).placings.map(p => p.teamId)).toEqual(
      range(1, 7).map(n => `t${n}`)
    );
  });
});
