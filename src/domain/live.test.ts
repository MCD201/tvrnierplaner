import { describe, expect, it } from "vitest";

import { parseBackup, serializeBackup } from "./backup";
import {
  courtStates,
  openMatches,
  planChanges,
  planTime,
  redistribute,
  reinstate,
  shiftPlan,
  shortenable,
  shortenPlan,
  withdraw,
  withdrawalOptions
} from "./live";
import { checkPlan, generatePlan, plannedMatches } from "./plan";
import { absolute, endOf, startOf } from "./time";
import { drawn, enter, fixedRng } from "./testing";
import type { Format, Tournament } from "./types";
import { createView, matchMode } from "./view";
import { defaultMode } from "./sports";

const FORMATS: [string, number, Partial<Format>][] = [
  ["Gruppen, alle Plätze", 16, { groupCount: 4, placement: "all" }],
  ["ungleiche Gruppen", 13, { groupCount: 3, placement: "third" }],
  ["reines K.-o.", 11, { kind: "knockout", placement: "all" }],
  ["jeder gegen jeden", 7, { kind: "roundRobin" }]
];

function planned(teams: number, format: Partial<Format>, seed = 1) {
  const t = drawn(teams, format);
  generatePlan(t, fixedRng(seed), { tries: 15 });
  return t;
}

/** Trägt die nächsten Spiele ein, die kleinere Nummer gewinnt */
function play(t: Tournament, count: number) {
  for (let i = 0; i < count; i++) {
    const next = openMatches(t).find(({ match }) => {
      const view = createView(t);
      return match.slots.every(s => view.resolve(s));
    });
    if (!next) return;
    const [a, b] = createView(t).matches.find(
      m => m.match.id === next.match.id
    )!.teamIds;
    const better = Number(a!.slice(1)) < Number(b!.slice(1));
    enter(
      t,
      next.match.id,
      better
        ? [
            [25, 10],
            [25, 11]
          ]
        : [
            [10, 25],
            [11, 25]
          ]
    );
  }
}

/** Alles, was der Plan falsch machen kann, außer am Ende zu überziehen */
const problems = (t: Tournament) =>
  checkPlan(t).filter(p => p.kind !== "outsideDay");

const entriesOf = (t: Tournament, ids: string[]) =>
  Object.fromEntries(ids.map(id => [id, t.plan!.entries[id]]));

describe.each(FORMATS)("Turniertag: %s", (_, teams, format) => {
  const stages = [0, 0.2, 0.45, 0.7, 0.9];

  it("verschiebt ohne neue Konflikte und behält Feld und Reihenfolge", () => {
    for (const stage of stages) {
      const t = planned(teams, format);
      t.days[0]!.breaks = [{ from: 720, to: 750 }];
      generatePlan(t, fixedRng(), { tries: 10 });
      play(t, Math.floor(t.draw!.matches.length * stage));
      const before = structuredClone(t);
      const open = openMatches(t);
      shiftPlan(t, 25);
      expect(problems(t)).toEqual([]);
      for (const { match, entry } of open) {
        const old = before.plan!.entries[match.id]!;
        expect(entry.court).toBe(old.court);
        expect(entry.start).toBeGreaterThanOrEqual(old.start);
      }
      expect(entriesOf(t, Object.keys(t.results))).toEqual(
        entriesOf(before, Object.keys(t.results))
      );
      const first = open[0]!.match.id;
      expect(t.plan!.entries[first]!.start).toBeGreaterThanOrEqual(
        before.plan!.entries[first]!.start + 25
      );
    }
  });

  it("verteilt auf weniger Felder neu", () => {
    for (const stage of stages)
      for (const seed of [1, 2, 3]) {
        const t = planned(teams, format, seed);
        play(t, Math.floor(t.draw!.matches.length * stage));
        const before = structuredClone(t);
        const from = startOf(openMatches(t)[0]!.entry) + 10;
        expect(
          redistribute(t, { from, courts: [1, 3], time: null }, fixedRng(), {
            tries: 5
          })
        ).toBe("ok");
        expect(problems(t)).toEqual([]);
        for (const { entry } of openMatches(t)) {
          expect(startOf(entry)).toBeGreaterThanOrEqual(from);
          expect(entry.court).not.toBe(2);
        }
        expect(openMatches(t).length).toBe(openMatches(before).length);
        expect(entriesOf(t, Object.keys(t.results))).toEqual(
          entriesOf(before, Object.keys(t.results))
        );
      }
  });

  it("kommt mit einem Ausfall zu jedem Zeitpunkt bis zum Endstand", () => {
    for (const stage of stages)
      for (const teamId of ["t1", "t5", `t${teams}`])
        for (const again of [false, true]) {
          const t = planned(teams, format);
          play(t, Math.floor(t.draw!.matches.length * stage));
          const options = withdrawalOptions(t, teamId);
          withdraw(t, teamId, options[again ? options.length - 1 : 0]!);
          expect(problems(t)).toEqual([]);
          if (again) {
            const from = startOf(
              openMatches(t)[0]?.entry ?? {
                day: 0,
                start: 0,
                minutes: 0,
                court: 1,
                referee: null
              }
            );
            withdraw(t, "t2", withdrawalOptions(t, "t2")[0]!);
            expect(
              redistribute(
                t,
                { from, courts: [1, 2, 3], time: null },
                fixedRng(),
                { tries: 3 }
              )
            ).toBe("ok");
            expect(problems(t)).toEqual([]);
          }
          play(t, 1000);
          expect(openMatches(t)).toEqual([]);
          const view = createView(t);
          const places = view.placings.map(p => p.teamId);
          expect(places).not.toContain(null);
          expect(new Set(places).size).toBe(places.length);
          expect(view.conflicts).toEqual([]);
          if (stage === 0) expect(places[0]).not.toBe(teamId);
          expect(parseBackup(serializeBackup(t))).toEqual(t);
        }
  });
});

describe("Verzug", () => {
  it("fängt Verzug in einer Pause auf", () => {
    const t = planned(16, {});
    t.days[0]!.breaks = [{ from: 720, to: 780 }];
    generatePlan(t, fixedRng(), { tries: 10 });
    const before = structuredClone(t);
    // Vormittags bis 12:00 zu 30 Minuten, 20 Minuten Verzug passen nicht mehr
    shiftPlan(t, 20);
    expect(problems(t)).toEqual([]);
    const afternoon = (x: Tournament) =>
      plannedMatches(x).find(p => p.entry.start >= 780)!.entry.start;
    expect(afternoon(before)).toBe(780);
    expect(afternoon(t)).toBe(780);
  });

  it("verschiebt ein einzelnes Feld, andere nur soweit nötig", () => {
    const t = planned(16, {});
    const before = structuredClone(t);
    shiftPlan(t, 20, 2);
    expect(problems(t)).toEqual([]);
    const moved = planChanges(before, t);
    expect(moved.some(c => c.to!.court === 2)).toBe(true);
    const first = (x: Tournament, court: number) =>
      plannedMatches(x).find(p => p.entry.court === court)!.entry.start;
    expect(first(t, 1)).toBe(first(before, 1));
    expect(first(t, 2)).toBe(first(before, 2) + 20);
  });

  it("lässt den zweiten Spieltag in Ruhe, wenn der erste genug Luft hat", () => {
    const t = drawn(12, { groupCount: 3 });
    t.days.push({ ...structuredClone(t.days[0]!) });
    t.planning.knockoutDay = 1;
    generatePlan(t, fixedRng(), { tries: 10 });
    const before = structuredClone(t);
    shiftPlan(t, 30);
    expect(planChanges(before, t).every(c => c.to!.day === 0)).toBe(true);
    expect(problems(t)).toEqual([]);
  });

  it("schätzt den Verzug aus Uhr und eingetragenen Ergebnissen", () => {
    const t = planned(16, {});
    t.days[0]!.date = "2027-06-12";
    const at = (time: string) => new Date(`2027-06-12T${time}`);
    expect(planTime(t, at("09:10"))).toBe(550);
    expect(planTime(t, new Date("2027-06-11T09:10"))).toBeNull();
    const delay = (time: string) =>
      Math.max(...courtStates(t, at(time)).map(c => c.delay));
    const { minutes } = plannedMatches(t)[0]!.entry;
    expect(delay("09:20")).toBe(0);
    expect(delay("08:00")).toBe(0);
    const late = new Date(at("09:00").getTime() + (minutes + 12) * 60_000);
    expect(Math.max(...courtStates(t, late).map(c => c.delay))).toBe(12);

    // Danach eingetragen: Das nächste Spiel fängt später an
    play(t, 3);
    for (const r of Object.values(t.results)) r.enteredAt = late.toISOString();
    expect(courtStates(t, late).map(c => c.delay)).toEqual([12, 12, 12]);
    expect(courtStates(t, late)[0]!.current).not.toBeNull();
  });

  it("meldet ohne Termin keinen Verzug, bevor heute etwas eingetragen ist", () => {
    const t = planned(16, {});
    const evening = new Date("2027-06-12T21:00");
    expect(planTime(t, evening)).toBeNull();
    play(t, 1);
    Object.values(t.results)[0]!.enteredAt = evening.toISOString();
    expect(planTime(t, evening)).toBeNull();
    const morning = new Date("2027-06-12T09:35");
    Object.values(t.results)[0]!.enteredAt = morning.toISOString();
    expect(planTime(t, morning)).toBe(575);
  });
});

describe("Kürzen", () => {
  it("rückt auf, lässt laufende Spiele und eigene Spielweisen in Ruhe", () => {
    const t = drawn(16, {});
    t.stageModes.final = {
      ...defaultMode("volleyball", "bestOf"),
      minutes: 60
    };
    generatePlan(t, fixedRng(), { tries: 20 });
    play(t, 6);
    const time = startOf(openMatches(t)[0]!.entry) + 5;
    const running = openMatches(t)
      .filter(p => startOf(p.entry) <= time)
      .map(p => p.match.id);
    expect(running.length).toBe(3);
    expect(shortenable(t, time).some(m => running.includes(m.id))).toBe(false);

    const endBefore = Math.max(...plannedMatches(t).map(p => endOf(p.entry)));
    const change = { sets: 1, setMinutes: 10, minutes: 15 };
    shortenPlan(t, { group: change, knockout: change }, 0, time);
    expect(problems(t)).toEqual([]);
    for (const { match, entry } of openMatches(t)) {
      const own =
        running.includes(match.id) ||
        (match.phase === "knockout" &&
          match.bestPlace === 1 &&
          match.size === 2);
      expect(matchMode(t, match).sets === 1 && entry.minutes === 15).toBe(!own);
    }
    const endAfter = Math.max(...plannedMatches(t).map(p => endOf(p.entry)));
    expect(endAfter).toBeLessThan(endBefore - 60);
    expect(parseBackup(serializeBackup(t))).toEqual(t);
  });
});

describe("Laufende Spiele beim Neuverteilen", () => {
  it("bleiben auf ihrem Feld, außer das Feld fällt aus", () => {
    const t = planned(16, {});
    play(t, 9);
    const wave = openMatches(t).slice(0, 3);
    const time = startOf(wave[0]!.entry) + 10;
    const before = structuredClone(t.plan!.entries);
    const from = time + 5;
    expect(
      redistribute(t, { from, courts: [1, 2], time }, fixedRng(), { tries: 5 })
    ).toBe("ok");
    expect(problems(t)).toEqual([]);
    for (const { match, entry } of wave) {
      const old = before[match.id]!;
      if (old.court === 3) {
        expect(startOf(t.plan!.entries[match.id]!)).toBeGreaterThanOrEqual(
          from
        );
      } else expect(t.plan!.entries[match.id]).toEqual(entry);
    }
  });
});

describe("Ausfall", () => {
  it("wertet je nach Wahl alle oder nur die offenen Gruppenspiele", () => {
    const t = planned(8, { groupCount: 2 });
    play(t, 4);
    const teamId = Object.values(t.results)[0]!.teamIds[0];
    const rowsOf = (x: Tournament) =>
      createView(x).groups.find(g => g.rows.some(r => r.teamId === teamId))!;
    expect(withdrawalOptions(t, teamId)).toEqual(["void", "lost"]);

    const lost = structuredClone(t);
    withdraw(lost, teamId, "lost");
    const lostRow = rowsOf(lost).rows.at(-1)!;
    expect(lostRow.teamId).toBe(teamId);
    expect(lostRow.played).toBe(3);

    withdraw(t, teamId, "void");
    const voidRow = rowsOf(t).rows.at(-1)!;
    expect(voidRow.teamId).toBe(teamId);
    expect(voidRow.played).toBe(0);
    expect(rowsOf(t).rows.every(r => r.played <= 2)).toBe(true);
    expect(rowsOf(t).total).toBe(3);

    reinstate(t, teamId);
    expect(rowsOf(t).total).toBe(6);
  });

  it("lässt in der K.-o.-Runde den Gegner weiterkommen", () => {
    const t = planned(16, {});
    play(t, 24);
    const quarter = createView(t).matches.find(
      m => m.match.phase === "knockout" && m.match.bestPlace === 1
    )!;
    const [out, opponent] = quarter.teamIds as [string, string];
    expect(withdrawalOptions(t, out)).toEqual(["knockout"]);
    const table = createView(t).groups.map(g => g.rows);
    withdraw(t, out, "knockout");
    const view = createView(t);
    expect(view.groups.map(g => g.rows)).toEqual(table);
    expect(view.resolve({ kind: "winner", matchId: quarter.match.id })).toBe(
      opponent
    );
    expect(view.resolve({ kind: "loser", matchId: quarter.match.id })).toBe(
      out
    );
  });

  it("verlangt erst das Los, bevor neu verteilt wird", () => {
    const t = planned(8, { groupCount: 2 });
    for (const { match } of openMatches(t))
      if (match.phase === "group")
        enter(t, match.id, [
          [25, 20],
          [20, 25]
        ]);
    expect(
      redistribute(
        t,
        { from: absolute(0, 700), courts: [1, 2, 3], time: null },
        fixedRng(),
        { tries: 1 }
      )
    ).toBe("needsLot");
  });
});
