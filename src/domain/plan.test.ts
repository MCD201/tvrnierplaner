import { describe, expect, it } from "vitest";

import {
  checkPlan,
  generatePlan,
  hasOutdatedMinutes,
  moveMatch,
  nextNotice,
  plannedMatches,
  refereeOptions,
  setReferee,
  summarizePlan,
  swapMatches,
  swapPlanTeams
} from "./plan";
import { drawn, fixedRng, playAll } from "./testing";
import { endOf, formatTime, parseTime, playingTimes, startOf } from "./time";
import type { Format, Tournament } from "./types";
import { createView } from "./view";
import { defaultDay, defaultMode } from "./volleyball";

const planned = (
  teamCount: number,
  format: Partial<Format> = {},
  change: (t: Tournament) => void = () => {},
  tries = 30
) => {
  const t = drawn(teamCount, format);
  t.planning.finalAlone = false;
  change(t);
  generatePlan(t, fixedRng(), { tries });
  return t;
};
const kinds = (t: Tournament) => [...new Set(checkPlan(t).map(p => p.kind))];
/** Ende in Minuten nach Beginn des ersten Tages */
const length = (t: Tournament) => {
  const { last } = summarizePlan(t)!;
  return last.day * 24 * 60 + last.minute - t.days[0]!.from;
};

describe("Zeiten", () => {
  it("wandelt Uhrzeiten um", () => {
    expect(formatTime(545)).toBe("09:05");
    expect(formatTime(24 * 60 + 30)).toBe("00:30");
    expect(parseTime("09:05")).toBe(545);
    for (const text of ["", "24:00", "9:60", "abc"])
      expect(parseTime(text)).toBeNull();
  });
  it("zieht Pausen ab, auch überlappende und halb außerhalb liegende", () => {
    const day = {
      ...defaultDay(),
      breaks: [
        { from: 720, to: 780 },
        { from: 700, to: 730 },
        { from: 500, to: 550 },
        { from: 1100, to: 1200 }
      ]
    };
    expect(playingTimes(day)).toEqual([
      { from: 550, to: 700 },
      { from: 780, to: 1080 }
    ]);
  });
});

describe("Dauer laut Konzept, 16 Teams auf 3 Feldern", () => {
  it.each([
    [{ kind: "knockout", placement: "third" }, 6],
    [{ placement: "third" }, 12],
    [{ placement: "all" }, 16],
    [{ groupCount: 2, qualifiers: 2, placement: "third" }, 21]
  ] as [Partial<Format>, number][])("%j: %i Runden", (format, rounds) => {
    const t = planned(16, format, x => (x.days[0]!.to = 23 * 60));
    expect(length(t)).toBe(rounds * 30);
    expect(checkPlan(t)).toEqual([]);
  });

  it("jeder gegen jeden: 40 Runden, wenn die Tage lang genug sind", () => {
    const t = planned(16, { kind: "roundRobin" }, x => {
      x.days = [defaultDay(), defaultDay(), defaultDay()];
      for (const day of x.days) day.to = day.from + 14 * 30;
    });
    expect(checkPlan(t)).toEqual([]);
    expect(summarizePlan(t)!.last).toEqual({ day: 2, minute: 540 + 12 * 30 });
  });

  it("rechnet mit unterschiedlich langen Spielen", () => {
    const t = planned(16, { placement: "third" }, x => {
      x.knockoutMode = defaultMode("bestOf");
    });
    expect(checkPlan(t)).toEqual([]);
    expect(length(t)).toBeLessThanOrEqual(480);
  });
});

describe("Automatischer Plan ist immer gültig", () => {
  const formats: Partial<Format>[] = [
    { kind: "roundRobin" },
    { kind: "knockout", placement: "all" },
    { kind: "knockout", placement: "none" },
    { groupCount: 2, qualifiers: 1, placement: "none" },
    { groupCount: 2, qualifiers: 2, placement: "third" },
    { groupCount: 3, qualifiers: 2, placement: "all" }
  ];
  const variants: ((t: Tournament) => void)[] = [
    () => {},
    t => {
      t.planning = { minRest: 20, finalAlone: true, knockoutDay: 0 };
      t.days[0]!.breaks = [{ from: 720, to: 765 }];
      t.stageModes.final = defaultMode("bestOf");
    },
    t => {
      t.courts = 7;
      t.knockoutMode = { ...defaultMode("fixed"), minutes: 50 };
      t.days = [
        { ...defaultDay(), to: 780 },
        { ...defaultDay(), from: 600 }
      ];
      t.planning.knockoutDay = 1;
    }
  ];
  for (const n of [6, 7, 9, 12, 13, 16, 22])
    it(`${n} Teams`, () => {
      for (const format of formats)
        for (const variant of variants) {
          const t = planned(n, format, variant, 2);
          // Reicht der Tag nicht, darf nur das gemeldet werden
          const other = kinds(t).filter(kind => kind !== "outsideDay");
          expect(other, JSON.stringify(format)).toEqual([]);
          expect(summarizePlan(t)!.overtime > 0).toBe(
            kinds(t).includes("outsideDay")
          );
        }
    });

  it("bleibt gültig, wenn die Ergebnisse feststehen", () => {
    const t = planned(16);
    playAll(t);
    const { resolve } = createView(t);
    expect(checkPlan(t, resolve)).toEqual([]);
  });

  it("kommt mit zwei Teams ohne Schiedsgericht aus", () => {
    const t = planned(2, { kind: "roundRobin" });
    expect(checkPlan(t)).toEqual([]);
    expect(Object.values(t.plan!.entries)[0]!.referee).toBeNull();
  });
});

describe("Planungsregeln", () => {
  it("verteilt die Schiedsrichtereinsätze gleichmäßig", () => {
    const { duties, backToBack } = summarizePlan(
      planned(16, {}, undefined, 200)
    )!;
    expect(duties.max - duties.min).toBeLessThanOrEqual(2);
    expect(backToBack).toBeLessThanOrEqual(4);
  });

  it("lässt das Finale allein laufen", () => {
    const t = planned(16, {}, x => (x.planning.finalAlone = true));
    const all = plannedMatches(t);
    const final = all.at(-1)!;
    expect(final.match.id).toBe("k-1-2-1");
    for (const { entry } of all.slice(0, -1))
      expect(endOf(entry)).toBeLessThanOrEqual(startOf(final.entry));
  });

  it("beginnt die K.-o.-Runde frühestens am gewählten Tag", () => {
    const t = planned(16, {}, x => {
      x.days = [defaultDay(), defaultDay()];
      x.planning.knockoutDay = 1;
    });
    for (const { match, entry } of plannedMatches(t))
      expect(entry.day).toBe(match.phase === "group" ? 0 : 1);
  });

  it("nummeriert die Spiele nach Uhrzeit", () => {
    const numbers = plannedMatches(planned(16)).map(p => p.match.number);
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
  });

  it("ist auch bei 64 Teams schnell genug", () => {
    const t = drawn(64, { kind: "roundRobin" });
    t.courts = 20;
    const before = performance.now();
    generatePlan(t, fixedRng(), { tries: 1 });
    expect(performance.now() - before).toBeLessThan(3000);
  });
});

describe("Prüfung", () => {
  const entry = (t: Tournament, id: string) => t.plan!.entries[id]!;

  it("erkennt jede Art von Fehler", () => {
    const cases: [string, (t: Tournament) => void][] = [
      ["court", t => (entry(t, "g-A-1-1").court = entry(t, "g-A-1-1").court)],
      ["outsideDay", t => (entry(t, "k-1-2-1").start = 1070)],
      ["unknownCourt", t => (entry(t, "g-A-1-1").court = 9)],
      ["noReferee", t => (entry(t, "g-A-1-1").referee = null)],
      ["missing", t => delete t.plan!.entries["g-A-1-1"]],
      ["inBreak", t => (t.days[0]!.breaks = [{ from: 600, to: 610 }])],
      ["tooEarly", t => (entry(t, "k-1-2-1").start = 540)],
      ["shortRest", t => (t.planning.minRest = 200)],
      [
        "team",
        t => {
          const match = t.draw!.matches[0]!;
          entry(t, match.id).referee = match.slots[0];
        }
      ]
    ];
    for (const [kind, change] of cases.slice(1)) {
      const t = planned(16);
      change(t);
      expect(kinds(t)).toContain(kind);
    }
    const t = planned(16);
    const [a, b] = plannedMatches(t);
    b!.entry.court = a!.entry.court;
    expect(checkPlan(t)).toContainEqual({
      kind: "court",
      matchId: b!.match.id,
      otherId: a!.match.id
    });
  });

  it("erkennt Doppelbelegung auch über Platzhalter", () => {
    const t = planned(16);
    // "1. Gruppe A" spielt das Viertelfinale und soll zugleich pfeifen
    const quarter = t.draw!.matches.find(m =>
      m.slots.some(s => s.kind === "rank" && s.groupId === "A" && s.rank === 1)
    )!;
    const other = t.draw!.matches.find(
      m => m.phase === "knockout" && m.round === 1 && m !== quarter
    )!;
    const { day, start } = entry(t, quarter.id);
    Object.assign(entry(t, other.id), {
      day,
      start,
      referee: { kind: "rank", groupId: "A", rank: 1 }
    });
    expect(kinds(t)).toContain("team");
  });
});

describe("Bearbeiten von Hand", () => {
  it("bietet nur freie Schiedsgerichte an", () => {
    const t = planned(16);
    for (const { match } of plannedMatches(t)) {
      const options = refereeOptions(t, match.id);
      expect(options.length).toBeGreaterThan(0);
      for (const { slot } of options.slice(0, 3)) {
        const copy = structuredClone(t);
        setReferee(copy, match.id, slot);
        expect(checkPlan(copy)).toEqual([]);
      }
    }
  });

  it("tauscht zwei Spiele und ersetzt unpassende Schiedsgerichte", () => {
    const t = planned(16);
    const all = plannedMatches(t);
    const [a, b] = [all[0]!, all[4]!];
    const before = [startOf(a.entry), startOf(b.entry)];
    swapMatches(t, a.match.id, b.match.id);
    const after = t.plan!.entries;
    expect(startOf(after[a.match.id]!)).toBe(before[1]);
    expect(startOf(after[b.match.id]!)).toBe(before[0]);
    expect(t.plan!.edited).toBe(true);
    for (const id of [a.match.id, b.match.id]) {
      const referee = after[id]!.referee!;
      const { slots } = t.draw!.matches.find(m => m.id === id)!;
      expect(slots).not.toContainEqual(referee);
    }
  });

  it("verschiebt ein Spiel ans Ende, ohne neue Fehler zu erzeugen", () => {
    const t = planned(16, { placement: "third" });
    moveMatch(t, "k-1-2-1", { day: 0, start: 17 * 60, court: 1 });
    expect(checkPlan(t)).toEqual([]);
  });

  it("folgt einem Tausch in der Auslosung", () => {
    const t = planned(16);
    const count = (id: string) =>
      Object.values(t.plan!.entries).filter(
        e => e.referee?.kind === "team" && e.referee.teamId === id
      ).length;
    const [one, two] = [count("t1"), count("t2")];
    t.plan = swapPlanTeams(t.plan!, "t1", "t2");
    expect([count("t1"), count("t2")]).toEqual([two, one]);
  });
});

it("zählt den Aushang nur nach Änderungen weiter", () => {
  const t = planned(8, { groupCount: 2 });
  const print = (now: string) => {
    t.notice = nextNotice(t, now);
    return [t.notice.revision, t.notice.printedAt];
  };
  expect(print("a")).toEqual([1, "a"]);
  expect(print("b")).toEqual([1, "a"]);
  t.teams[0]!.name = "Umbenannt";
  expect(print("c")).toEqual([2, "c"]);
  const { court } = t.plan!.entries["g-A-1-1"]!;
  t.plan!.entries["g-A-1-1"]!.court = 9;
  expect(print("d")).toEqual([3, "d"]);
  t.plan!.entries["g-A-1-1"]!.court = court;
  expect(print("e")).toEqual([4, "e"]);
});

it("erkennt einen geänderten Takt", () => {
  const t = planned(8, { groupCount: 2 });
  expect(hasOutdatedMinutes(t)).toBe(false);
  t.groupMode.minutes = 25;
  expect(hasOutdatedMinutes(t)).toBe(true);
});
