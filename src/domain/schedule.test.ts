import { describe, expect, it } from "vitest";

import { generatePlan, moveMatch, plannedMatches } from "./plan";
import { planGrid, teamSchedule } from "./schedule";
import { drawn, fixedRng, playAll } from "./testing";
import type { Format, Tournament } from "./types";
import { createView } from "./view";
import { defaultMode } from "./sports";

const planned = (
  teamCount: number,
  format: Partial<Format> = {},
  change: (t: Tournament) => void = () => {}
) => {
  const t = drawn(teamCount, format);
  change(t);
  generatePlan(t, fixedRng(), { tries: 5 });
  return t;
};

/** Belegte Tabellenzellen pro Zeile, Verbundzellen mitgezählt */
const covered = (t: Tournament, extraRow = false) => {
  const rows = planGrid(t, 0, extraRow).filter(row => !row.pause);
  const counts = rows.map(() => 0);
  rows.forEach((row, i) =>
    row.cells.forEach(cell => {
      for (let j = 0; j < (cell?.span ?? 0); j++) counts[i + j]!++;
    })
  );
  return { rows, counts };
};
const shown = (t: Tournament) =>
  planGrid(t, 0)
    .flatMap(row => row.cells.flatMap(cell => cell?.items ?? []))
    .map(p => p.match.id);

describe("Zeitplan als Tabelle", () => {
  it("zeigt jedes Spiel genau einmal", () => {
    const t = planned(16);
    expect(shown(t).toSorted()).toEqual(
      t.draw!.matches.map(m => m.id).toSorted()
    );
  });

  it("füllt bei unterschiedlich langen Spielen jede Zeile", () => {
    const t = planned(16, {}, x => {
      x.knockoutMode = defaultMode("volleyball", "bestOf");
      x.stageModes.sf = { ...defaultMode("volleyball", "fixed"), minutes: 50 };
    });
    const { rows, counts } = covered(t, true);
    expect(rows.some(row => row.cells.includes(null))).toBe(true);
    expect(counts).toEqual(counts.map(() => t.courts));
  });

  it("zeigt überschneidende Spiele gemeinsam", () => {
    const t = planned(16);
    const [first, second] = plannedMatches(t);
    moveMatch(t, second!.match.id, {
      day: 0,
      start: first!.entry.start + 10,
      court: first!.entry.court
    });
    const cell = planGrid(t, 0)[0]!.cells[first!.entry.court - 1]!;
    const ids = cell.items.map(p => p.match.id);
    expect(ids.slice(0, 2)).toEqual([first!.match.id, second!.match.id]);
    expect(shown(t)).toHaveLength(t.draw!.matches.length);
    const { counts } = covered(t);
    expect(counts).toEqual(counts.map(() => t.courts));
  });

  it("zeigt Pausen und eine freie Zeile am Ende", () => {
    const t = planned(8, { groupCount: 2 }, x => {
      x.days[0]!.breaks = [{ from: 600, to: 630 }];
    });
    const rows = planGrid(t, 0, true);
    expect(rows.find(row => row.pause)?.start).toBe(600);
    expect(rows.at(-1)!.cells.every(cell => cell?.items.length === 0)).toBe(
      true
    );
  });

  it("hat auch ohne Spiele eine Zeile zum Verschieben", () => {
    const t = planned(8, { groupCount: 2 });
    t.days.push({ ...t.days[0]!, from: 600 });
    expect(planGrid(t, 1, true).map(row => row.start)).toEqual([600]);
  });
});

describe("Plan pro Team", () => {
  it("nennt feste Einsätze und mögliche nach der Vorrunde", () => {
    const t = planned(16);
    const { resolve } = createView(t);
    for (const team of t.teams) {
      const { fixed, possible } = teamSchedule(t, team.id, resolve);
      expect(fixed.filter(item => item.role === "play")).toHaveLength(3);
      expect(possible.map(p => p.slot.kind)).toEqual(Array(4).fill("rank"));
    }
  });

  it("nennt im K.-o. die Folgespiele für Sieg und Niederlage", () => {
    const t = planned(8, { kind: "knockout", placement: "all" });
    const { fixed, possible } = teamSchedule(t, "t1", createView(t).resolve);
    expect(fixed.filter(item => item.role === "play")).toHaveLength(1);
    expect(possible.map(p => p.slot.kind)).toEqual(["winner", "loser"]);
  });

  it("kennt am Ende alle Einsätze", () => {
    const t = planned(16);
    playAll(t);
    const { resolve } = createView(t);
    for (const team of t.teams) {
      const { fixed, possible } = teamSchedule(t, team.id, resolve);
      expect(fixed.filter(item => item.role === "play")).toHaveLength(6);
      expect(possible).toEqual([]);
    }
  });
});
