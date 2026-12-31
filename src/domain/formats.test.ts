import { describe, expect, it } from "vitest";

import { parseBackup, serializeBackup } from "./backup";
import { checkFormat } from "./draw";
import { matchesPerTeam } from "./estimate";
import { redistribute, withdraw } from "./live";
import { checkPlan, generatePlan } from "./plan";
import { checkResult, maxSets, sideScores } from "./result";
import {
  applyFormat,
  applySport,
  defaultMode,
  defaultTableRules,
  modeKinds
} from "./sports";
import { lotKey, matchPoints } from "./table";
import { drawn, enter, fixedRng, playAll } from "./testing";
import { SPORTS, type SetScore, type Tournament } from "./types";
import { createView, mustDecide } from "./view";

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

function expectCompletePlacings(t: Tournament) {
  const { placings, conflicts } = createView(t);
  expect(conflicts).toEqual([]);
  expect(placings.every(p => p.teamId !== null)).toBe(true);
  expect(new Set(placings.map(p => p.teamId)).size).toBe(t.teams.length);
  let next = 1;
  while (next <= t.teams.length) {
    const shared = placings.filter(p => p.from === next);
    expect(shared.length).toBeGreaterThan(0);
    expect(shared.every(p => p.to === next + shared.length - 1)).toBe(true);
    next += shared.length;
  }
}

describe("Trostrunde", () => {
  it.each(range(2, 64))("%i Teams: alle Plätze, mindestens zwei Spiele", n => {
    const t = drawn(n, { kind: "knockout", placement: "consolation" });
    playAll(t);
    expectCompletePlacings(t);
    const view = createView(t);
    expect(view.placings.slice(0, 2).map(p => p.teamId)).toEqual(["t1", "t2"]);
    if (n >= 5) expect(matchesPerTeam(t.draw!).min).toBeGreaterThanOrEqual(2);
    expect(parseBackup(serializeBackup(t))).toEqual(t);
  });

  it("führt bei 16 Teams über Viertelfinale, Halbfinale und Finale", () => {
    const { matches } = drawn(16, {
      kind: "knockout",
      placement: "consolation"
    }).draw!;
    // 15 Hauptrunde, Platz 3 und 7 in der Trostrunde
    expect(matches).toHaveLength(23);
    expect(
      matches.filter(m => m.phase === "knockout" && m.bestPlace === 9)
    ).toHaveLength(7);
  });

  it.each([5, 8, 11, 12, 16, 24])("%i Teams: der Plan stimmt", n => {
    const t = drawn(n, { kind: "knockout", placement: "consolation" });
    generatePlan(t, fixedRng(), { tries: 10 });
    expect(checkPlan(t)).toEqual([]);
  });
});

describe("Beste Gruppendritte", () => {
  const formats = [
    { teams: 24, groupCount: 6, qualifiers: 2, wildcards: 4 },
    { teams: 12, groupCount: 3, qualifiers: 2, wildcards: 2 },
    { teams: 9, groupCount: 3, qualifiers: 1, wildcards: 1 },
    { teams: 20, groupCount: 6, qualifiers: 2, wildcards: 4 },
    { teams: 14, groupCount: 4, qualifiers: 3, wildcards: 2 }
  ];

  it.each(formats)(
    "$teams Teams in $groupCount Gruppen",
    ({ teams, ...format }) => {
      for (const placement of ["all", "third", "none"] as const) {
        const t = drawn(teams, { ...format, placement });
        generatePlan(t, fixedRng(), { tries: 5 });
        const kinds = new Set(checkPlan(t).map(p => p.kind));
        kinds.delete("outsideDay");
        expect([...kinds]).toEqual([]);
        playAll(t);
        expectCompletePlacings(t);
        expect(createView(t).placings[0]!.teamId).toBe("t1");
        expect(parseBackup(serializeBackup(t))).toEqual(t);
      }
    }
  );

  it("trifft in der ersten Runde nicht auf die eigene Gruppe", () => {
    for (const seed of range(1, 30)) {
      const t = drawn(24, { groupCount: 6, qualifiers: 2, wildcards: 4 });
      const rng = fixedRng(seed);
      const score = (): SetScore =>
        rng() < 0.5
          ? [25, Math.floor(rng() * 24)]
          : [Math.floor(rng() * 24), 25];
      for (const m of t.draw!.matches)
        if (m.phase === "group") enter(t, m.id, [score(), score()]);
      const view = createView(t);
      if (view.wildcards!.ties.length > 0 || !view.wildcards!.complete)
        continue;
      const groupOf = (id: string | null) =>
        t.draw!.groups.find(g => g.teamIds.includes(id!))!.id;
      const first = view.matches.filter(
        ({ match }) =>
          match.phase === "knockout" &&
          match.round === 1 &&
          match.bestPlace === 1
      );
      expect(first).toHaveLength(8);
      for (const { teamIds } of first)
        expect(groupOf(teamIds[0])).not.toBe(groupOf(teamIds[1]));
      const best = view.wildcards!.rows.slice(0, 4).map(r => r.teamId);
      const playing = first.flatMap(m => m.teamIds);
      expect(best.every(id => playing.includes(id))).toBe(true);
    }
  });

  it("lost nur, wenn der Gleichstand über das Weiterkommen entscheidet", () => {
    const t = drawn(9, { groupCount: 3, qualifiers: 1, wildcards: 1 });
    // In jeder Gruppe dieselben Ergebnisse
    for (const { id, slots } of t.draw!.matches.filter(
      m => m.phase === "group"
    )) {
      const group = t.draw!.groups.find(g => id.startsWith(`g-${g.id}-`))!;
      const [a, b] = slots.map(s =>
        s.kind === "team" ? group.teamIds.indexOf(s.teamId) : -1
      );
      const set: SetScore = a! < b! ? [25, 15] : [15, 25];
      enter(t, id, [set, set]);
    }
    const { wildcards } = createView(t);
    expect(wildcards!.ties).toHaveLength(1);
    const tie = wildcards!.ties[0]!;
    expect(tie).toHaveLength(3);
    const best = { kind: "best", rank: 2, index: 1 } as const;
    expect(createView(t).resolve(best)).toBeNull();
    t.lots[lotKey(tie)] = tie.toReversed();
    expect(createView(t).resolve(best)).toBe(tie.at(-1));
  });

  it("vergleicht verschieden große Gruppen je Spiel", () => {
    const t = drawn(7, { groupCount: 2, qualifiers: 1, wildcards: 1 });
    playAll(t);
    const rows = createView(t).wildcards!.rows;
    expect(new Set(rows.map(r => r.played))).toEqual(new Set([2, 3]));
    expect(rows[0]!.points / rows[0]!.played).toBeGreaterThanOrEqual(
      rows[1]!.points / rows[1]!.played
    );
  });

  it("bleibt bei Ausfall und Neuverteilung stimmig", () => {
    for (const played of [6, 20, 36]) {
      const t = drawn(24, { groupCount: 6, qualifiers: 2, wildcards: 4 });
      t.courts = 5;
      const rng = fixedRng(4);
      generatePlan(t, rng, { tries: 5 });
      const order = t.draw!.matches.toSorted((a, b) => a.number - b.number);
      for (const m of order.slice(0, played)) {
        const [a, b] = createView(t).matches.find(
          v => v.match.id === m.id
        )!.teamIds;
        if (!a || !b) continue;
        const margin = Math.abs(Number(a.slice(1)) - Number(b.slice(1)));
        const set: SetScore =
          Number(a.slice(1)) < Number(b.slice(1))
            ? [25, 25 - margin]
            : [25 - margin, 25];
        enter(t, m.id, [set, set]);
      }
      withdraw(t, "t9", played === 36 ? "knockout" : "void");
      expect(
        redistribute(
          t,
          { from: 15 * 60, courts: [1, 2, 3, 4], time: null },
          rng,
          { tries: 5 }
        )
      ).toBe("ok");
      const kinds = new Set(checkPlan(t).map(p => p.kind));
      kinds.delete("outsideDay");
      expect([...kinds]).toEqual([]);
    }
  });

  it("prüft Anzahl der Runden und der besten Dritten", () => {
    const { format } = drawn(16, {});
    expect(checkFormat({ ...format, wildcards: 4 }, 16)).toEqual([]);
    expect(checkFormat({ ...format, wildcards: 5 }, 16)).toEqual([
      "tooManyWildcards"
    ]);
    expect(checkFormat({ ...format, qualifiers: 4, wildcards: 1 }, 16)).toEqual(
      ["tooManyWildcards"]
    );
    expect(checkFormat({ ...format, kind: "swiss", rounds: 9 }, 16)).toEqual([
      "tooManyRounds"
    ]);
  });
});

describe("Sportarten", () => {
  it.each(SPORTS)("%s: Vorlage ist vollständig und spielbar", sport => {
    const t = drawn(8, { groupCount: 2 });
    applySport(t, sport);
    expect(modeKinds(sport)).toContain(t.groupMode.kind);
    for (const kind of modeKinds(sport))
      expect(defaultMode(sport, kind).kind).toBe(kind);
    expect(parseBackup(serializeBackup(t))).toEqual(t);
  });

  const football = defaultMode("football");
  const basketball = defaultMode("basketball");

  it("nimmt Tore als ein Ergebnis und verlangt nur im K.-o. einen Sieger", () => {
    const t = drawn(8, { groupCount: 2 });
    const [group, final] = [t.draw!.matches[0]!, t.draw!.matches.at(-1)!];
    expect(mustDecide(group, football)).toBe(false);
    expect(mustDecide(final, football)).toBe(true);
    expect(mustDecide(group, basketball)).toBe(true);
    expect(maxSets(defaultMode("handball"), false)).toBe(1);
    expect(checkResult([[2, 2]], football, false).errors).toEqual([]);
    expect(checkResult([[2, 2]], football, true).errors).toEqual([
      "needsDecider"
    ]);
    const shootout: SetScore[] = [
      [2, 2],
      [4, 3]
    ];
    expect(checkResult(shootout, football, true)).toEqual({
      errors: [],
      hints: []
    });
    expect(sideScores(shootout, football)).toEqual(["2 (4)", "2 (3)"]);
    expect(sideScores([[3, 1]], football)).toEqual(["3", "1"]);
  });

  it("vergibt Punkte für Sieg, Unentschieden und Sieg nach Entscheidung", () => {
    const rules = defaultTableRules("football");
    expect(matchPoints([[3, 1]], football, rules)).toEqual([3, 0]);
    expect(matchPoints([[1, 1]], football, rules)).toEqual([1, 1]);
    expect(
      matchPoints(
        [
          [1, 1],
          [0, 1]
        ],
        football,
        { ...rules, winNarrow: 2, lossNarrow: 1 }
      )
    ).toEqual([1, 2]);
  });

  it("zählt die Entscheidung nicht zur Tordifferenz", () => {
    const t = drawn(4, { kind: "roundRobin" });
    applySport(t, "football");
    const [a, b] = createView(t).matches[0]!.teamIds;
    enter(t, t.draw!.matches[0]!.id, [
      [2, 2],
      [5, 4]
    ]);
    const { rows } = createView(t).groups[0]!;
    const row = rows.find(r => r.teamId === a)!;
    expect(row).toMatchObject({ ballsWon: 2, ballsLost: 2, wins: 1 });
    expect(rows.find(r => r.teamId === b)!.losses).toBe(1);
  });

  it("wertet kampflose Spiele mit einem Torergebnis", () => {
    const t = drawn(8, { groupCount: 2 });
    applySport(t, "football");
    withdraw(t, "t1", "lost");
    const row = createView(t).groups[0]!.rows.find(r => r.played === 1)!;
    expect(row).toMatchObject({ points: 3, ballsWon: 2, ballsLost: 0 });
  });

  it("passt Regeln beim Wechsel der Turnierform an", () => {
    const t = drawn(8, { groupCount: 2 });
    applyFormat(t, { kind: "swiss" });
    expect(t.tableRules.order.slice(0, 2)).toEqual([
      "points",
      "opponentPoints"
    ]);
    applyFormat(t, { kind: "knockout", placement: "consolation" });
    expect(t.tableRules).toEqual(defaultTableRules("volleyball"));
    applyFormat(t, { kind: "groupsKnockout" });
    expect(t.format.placement).toBe("third");
  });
});
