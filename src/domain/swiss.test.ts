import { describe, expect, it } from "vitest";

import { parseBackup, serializeBackup } from "./backup";
import { maxSwissRounds, type Rng } from "./draw";
import { matchesPerTeam } from "./estimate";
import { redistribute, withdraw } from "./live";
import { checkPlan, generatePlan, summarizePlan } from "./plan";
import { drawRound, pairKey, swissState } from "./swiss";
import { drawn, enter, fixedRng } from "./testing";
import type { SetScore, Tournament } from "./types";
import { createView } from "./view";

const swiss = (teams: number, rounds: number) =>
  drawn(teams, { kind: "swiss", rounds });

/** Spielt die offenen Spiele der laufenden Runde mit zufälligen Ergebnissen */
function playRound(t: Tournament, rng: Rng, count = Infinity) {
  const { current } = swissState(t)!;
  let played = 0;
  for (const { match, status } of createView(t).matches) {
    if (match.phase !== "group" || match.round !== current) continue;
    if (status !== "open" || played++ >= count) continue;
    const set = (): SetScore =>
      rng() < 0.5 ? [25, Math.floor(rng() * 24)] : [Math.floor(rng() * 24), 25];
    enter(t, match.id, [set(), set()]);
  }
}

function playOut(t: Tournament, rng: Rng) {
  for (;;) {
    playRound(t, rng);
    const { next } = swissState(t)!;
    if (next === null) return;
    drawRound(t, next, rng);
  }
}

const meetings = (t: Tournament) =>
  createView(t).matches.flatMap(({ teamIds: [a, b] }) =>
    a && b ? pairKey(a, b) : []
  );

describe("Schweizer System", () => {
  it.each([3, 4, 5, 6, 7, 8, 9, 12, 15, 16, 17, 24, 33, 64])(
    "%i Teams: keine Begegnung doppelt, höchstens ein Freilos",
    n => {
      for (const seed of [1, 2, 3]) {
        const rounds = Math.min(maxSwissRounds(n), 9);
        const t = swiss(n, rounds);
        const rng = fixedRng(seed);
        playOut(t, rng);
        const view = createView(t);
        const pairs = meetings(t);
        expect(pairs).toHaveLength(rounds * Math.floor(n / 2));
        expect(new Set(pairs).size).toBe(pairs.length);
        const byes = [...view.byes.values()].flat();
        expect(byes).toHaveLength(n % 2 === 1 ? rounds : 0);
        expect(new Set(byes).size).toBe(byes.length);
        expect(view.groups[0]!.complete).toBe(true);
        expect(view.groups[0]!.rows.every(r => r.played === rounds)).toBe(true);
      }
    }
  );

  it("paart Nachbarn in der Tabelle", () => {
    const t = swiss(8, 3);
    for (const { match } of createView(t).matches.slice(0, 4))
      enter(t, match.id, [
        [25, 10],
        [25, 10]
      ]);
    drawRound(t, 2, fixedRng());
    const winners = new Set(["t1", "t2", "t3", "t4"]);
    const second = createView(t).matches.slice(4, 8);
    const mixed = second.filter(
      m => winners.has(m.teamIds[0]!) !== winners.has(m.teamIds[1]!)
    );
    expect(mixed).toEqual([]);
  });

  it("lost erst, wenn die Runde beendet ist", () => {
    const t = swiss(8, 3);
    expect(swissState(t)).toMatchObject({ current: 1, open: 4, next: null });
    playRound(t, fixedRng());
    expect(swissState(t)).toMatchObject({ next: 2, canRedraw: false });
    drawRound(t, 2, fixedRng());
    expect(swissState(t)).toMatchObject({ current: 2, canRedraw: true });
    playRound(t, fixedRng(), 1);
    expect(swissState(t)).toMatchObject({ open: 3, canRedraw: false });
  });

  it("zählt Freilos und Gegnerpunkte", () => {
    const t = swiss(3, 2);
    expect(createView(t).byes).toEqual(new Map([[1, ["t3"]]]));
    expect(createView(t).groups[0]!.rows.every(r => r.points === 0)).toBe(true);
    playRound(t, fixedRng());
    const rows = createView(t).groups[0]!.rows;
    const bye = rows.find(r => r.teamId === "t3")!;
    expect(bye).toMatchObject({ points: 2, wins: 1, opponentPoints: 2 });
    const [a, b] = ["t1", "t2"].map(id => rows.find(r => r.teamId === id)!);
    expect(a!.opponentPoints).toBe(b!.points);
  });

  it.each([5, 8, 9, 12, 16, 17])(
    "%i Teams: der Plan stimmt vor und nach jeder Auslosung",
    n => {
      const rounds = Math.min(5, maxSwissRounds(n));
      const t = swiss(n, rounds);
      const rng = fixedRng(n);
      t.days[0]!.to = 24 * 60 - 1;
      t.courts = Math.max(1, Math.floor(n / 5));
      generatePlan(t, rng, { tries: 10 });
      expect(checkPlan(t)).toEqual([]);
      for (;;) {
        playRound(t, rng);
        const { next } = swissState(t)!;
        if (next === null) break;
        drawRound(t, next, rng);
        expect(checkPlan(t)).toEqual([]);
      }
      const { duties } = summarizePlan(t)!;
      expect(duties.max - duties.min).toBeLessThanOrEqual(2);
      expect(parseBackup(serializeBackup(t))).toEqual(t);
    }
  );

  it("braucht mit 16 Teams auf 3 Feldern für 5 Runden 15 Takte", () => {
    const t = swiss(16, 5);
    generatePlan(t, fixedRng(), { tries: 30 });
    expect(t.draw!.matches).toHaveLength(40);
    expect(summarizePlan(t)!.last.minute).toBe(9 * 60 + 15 * 30);
    expect(matchesPerTeam(t.draw!)).toEqual({ min: 5, max: 5 });
    expect(matchesPerTeam(swiss(9, 4).draw!)).toEqual({ min: 3, max: 4 });
  });

  it.each([8, 9, 16])("%i Teams: ein Ausfall wird nicht mehr gelost", n => {
    for (const early of [true, false]) {
      const t = swiss(n, 4);
      t.courts = Math.floor((n - 1) / 3);
      const rng = fixedRng(3);
      generatePlan(t, rng, { tries: 10 });
      playRound(t, rng);
      if (early) withdraw(t, "t4", "lost");
      drawRound(t, 2, rng);
      if (!early) withdraw(t, "t4", "lost");
      expect(checkPlan(t)).toEqual([]);
      playOut(t, rng);
      const { groups, matches, placings } = createView(t);
      const later = matches.filter(
        m => m.match.round > 2 && m.teamIds.includes("t4")
      );
      expect(later).toEqual([]);
      expect(groups[0]!.rows.at(-1)!.teamId).toBe("t4");
      expect(placings.at(-1)!.teamId).toBe("t4");
      expect(new Set(meetings(t)).size).toBe(meetings(t).length);
      expect(checkPlan(t)).toEqual([]);
    }
  });

  it("lässt sich mitten in einer Runde neu verteilen", () => {
    for (const count of [0, 3, 8]) {
      const t = swiss(16, 5);
      const rng = fixedRng(2);
      generatePlan(t, rng, { tries: 10 });
      playRound(t, rng);
      drawRound(t, 2, rng);
      playRound(t, rng, count);
      const result = redistribute(
        t,
        { from: 13 * 60, courts: [1, 3], time: null },
        rng,
        { tries: 10 }
      );
      expect(result).toBe("ok");
      const kinds = new Set(checkPlan(t).map(p => p.kind));
      kinds.delete("outsideDay");
      expect([...kinds]).toEqual([]);
    }
  });
});
