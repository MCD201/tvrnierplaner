import { describe, expect, it } from "vitest";

import { SPORTS } from "../types";
import { computeChances, hasChances, type Chances } from "./chances";
import { pairings } from "./fixtures";
import { createPlayoffs, startPlayoffs } from "./playoff-plan";
import { applyLeagueSport, createLeague } from "./presets";
import type { League } from "./types";

/** Liga ohne Termine, die spielen für die Wahrscheinlichkeit keine Rolle */
function league(teams: number, size: 2 | 4 | 8, legs: 1 | 2 = 2): League {
  const l = createLeague("Liga", "l", "2027-01-01T00:00:00.000Z", "handball");
  l.legs = legs;
  for (let i = 0; i < teams; i++)
    l.teams.push({
      id: `t${i}`,
      name: `Team ${i}`,
      venueId: null,
      homeTimes: [],
      blocked: []
    });
  l.fixtures = pairings(teams, legs).map((p, i) => ({
    id: `s${i + 1}`,
    number: i + 1,
    round: p.round + 1,
    home: `t${p.home}`,
    away: `t${p.away}`
  }));
  l.playoffs = createPlayoffs(size);
  return l;
}

function play(l: League, home: string, away: string, a: number, b: number) {
  const f = l.fixtures!.find(x => x.home === home && x.away === away)!;
  l.results[f.id] = { sets: [[a, b]], teamIds: [home, away], enteredAt: null };
}
/** Das Team mit der kleineren Nummer gewinnt, außer der Ausnahme */
function playAll(l: League, until = Infinity) {
  for (const f of l.fixtures!.filter(x => x.round <= until))
    play(
      l,
      f.home,
      f.away,
      ...((f.home < f.away ? [30, 20] : [20, 30]) as [number, number])
    );
}

function chances(l: League, runs = 1000): Chances {
  const work = computeChances(l, runs);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
const value = (c: Chances, id: string) => c.get(id)!.value;
const sum = (c: Chances) => [...c.values()].reduce((a, x) => a + x.value, 0);

describe("Wahrscheinlichkeit für die Play-offs", () => {
  it("verteilt für jede Sportart genau so viele Plätze, wie es gibt", () => {
    for (const sport of SPORTS) {
      const l = league(6, 4);
      applyLeagueSport(l, sport);
      const [f] = l.fixtures!;
      l.results[f!.id] = {
        sets:
          l.mode.kind === "goals"
            ? [[5, 3]]
            : [
                [25, 9],
                [25, 9],
                [25, 9]
              ],
        teamIds: [f!.home, f!.away],
        enteredAt: null
      };
      const c = chances(l, 200);
      expect(sum(c)).toBeCloseTo(4);
      expect(value(c, f!.home)).toBeGreaterThan(value(c, f!.away));
    }
  });

  it("zeigt sich nur mit Play-offs, Ergebnissen und vor dem Beginn", () => {
    const l = league(4, 2);
    expect(hasChances(l)).toBe(false);
    playAll(l);
    expect(hasChances(l)).toBe(true);
    l.from = "2027-09-06";
    l.to = "2028-05-28";
    const started = structuredClone(l);
    startPlayoffs(started, "2027-09-01");
    expect(hasChances(started)).toBe(false);
    l.playoffs = null;
    expect(hasChances(l)).toBe(false);
  });

  it("gibt bei gleichem Stand gleiche Werte", () => {
    const l = league(6, 2);
    playAll(l, 3);
    expect(chances(l)).toEqual(chances(structuredClone(l)));
  });

  it("wertet einen hohen Sieg stärker als einen knappen", () => {
    const after = (goals: number) => {
      const l = league(6, 2);
      play(l, "t0", "t1", goals, 20);
      return value(chances(l, 4000), "t0");
    };
    expect(after(35)).toBeGreaterThan(after(21) + 0.05);
  });

  it("berücksichtigt die Stärke der bisherigen Gegner", () => {
    const l = league(6, 2);
    // t4 ist stark, t5 schwach. t0 und t1 gewinnen gleich hoch gegen sie.
    for (const other of ["t2", "t3"]) {
      play(l, "t4", other, 35, 20);
      play(l, other, "t5", 35, 20);
    }
    play(l, "t0", "t4", 26, 24);
    play(l, "t1", "t5", 26, 24);
    const c = chances(l, 4000);
    expect(value(c, "t0")).toBeGreaterThan(value(c, "t1") + 0.05);
  });

  it("lernt den Heimvorteil aus den Ergebnissen", () => {
    // Nach der Hinrunde mit lauter gleichen Heimsiegen hat t0 nur noch
    // Auswärtsspiele oder nur noch Heimspiele
    const withRest = (side: "home" | "away") => {
      const l = league(6, 2);
      for (const f of l.fixtures!)
        if (f.home !== "t0" && f.away !== "t0") play(l, f.home, f.away, 32, 22);
        else if (f[side] !== "t0") play(l, f.home, f.away, 25, 25);
      return value(chances(l), "t0");
    };
    expect(withRest("home")).toBeGreaterThan(withRest("away") + 0.2);
  });

  it("nutzt kampflose Spiele nicht für die Stärke, aber für die Tabelle", () => {
    const l = league(4, 2);
    play(l, "t2", "t3", 25, 25);
    const before = value(chances(l, 4000), "t0");
    const f = l.fixtures!.find(x => x.home === "t0" && x.away === "t1")!;
    l.forfeits[f.id] = "t0";
    const forfeit = value(chances(l, 4000), "t0");
    delete l.forfeits[f.id];
    play(l, "t0", "t1", 40, 15);
    expect(forfeit).toBeGreaterThan(before);
    expect(value(chances(l, 4000), "t0")).toBeGreaterThan(forfeit);
  });

  it("steht nach dem letzten Spiel fest", () => {
    const l = league(5, 2);
    playAll(l);
    expect([...chances(l, 50).values()]).toEqual(
      [1, 1, 0, 0, 0].map(x => ({ value: x, isCertain: true }))
    );
    // Ein Punktabzug wirft das erste Team hinaus
    l.penalties.push({ id: "1", teamId: "t0", points: 50, reason: "" });
    expect(value(chances(l, 50), "t0")).toBe(0);
  });

  it("lässt einen Gleichstand vor dem Los offen", () => {
    const l = league(3, 2, 1);
    for (const f of l.fixtures!) play(l, f.home, f.away, 20, 20);
    for (const { value: x, isCertain } of chances(l).values()) {
      expect(x).toBeCloseTo(2 / 3, 1);
      expect(isCertain).toBe(false);
    }
  });

  it("gibt zurückgezogenen Teams keine Aussicht", () => {
    const l = league(5, 4);
    playAll(l, 1);
    l.withdrawals.t0 = "void";
    const c = chances(l, 50);
    expect(c.get("t0")).toEqual({ value: 0, isCertain: true });
    // Es bleiben genau vier Teams für vier Plätze
    expect(c.get("t4")).toEqual({ value: 1, isCertain: true });
  });

  it("nennt nur sicher, was kein Ausgang mehr ändern kann", () => {
    let certain = 0;
    for (const until of [3, 4, 5]) {
      const l = league(4, 2);
      playAll(l, until);
      const c = chances(l, 50);
      const open = l.fixtures!.filter(f => !l.results[f.id]);
      const reached = new Map(
        l.teams.map(team => [team.id, new Set<number>()])
      );
      for (let code = 0; code < 3 ** open.length; code++) {
        const end = structuredClone(l);
        open.forEach((f, i) => {
          const kind = Math.floor(code / 3 ** i) % 3;
          const [a, b] = [
            [90, 1],
            [9, 9],
            [1, 90]
          ][kind]!;
          play(end, f.home, f.away, a!, b!);
        });
        for (const [id, x] of chances(end, 10)) reached.get(id)!.add(x.value);
      }
      for (const [id, x] of c)
        if (x.isCertain) {
          certain++;
          expect([...reached.get(id)!]).toEqual([x.value]);
        }
    }
    expect(certain).toBeGreaterThan(2);
  });
});
