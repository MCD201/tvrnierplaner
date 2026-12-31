import { describe, expect, it } from "vitest";

import { estimateMinutes, matchesPerTeam, usableCourts } from "./estimate";
import { lotKey } from "./table";
import { drawn, enter, playAll } from "./testing";
import type { Format, Tournament } from "./types";
import { createView, matchMode } from "./view";
import { defaultMode } from "./volleyball";

const find = (t: Tournament, id: string) =>
  createView(t).matches.find(m => m.match.id === id)!;

describe("createView", () => {
  it("füllt die K.-o.-Runde erst nach vollständiger Gruppe", () => {
    const t = drawn(4, { groupCount: 2, qualifiers: 1 });
    expect(find(t, "k-1-2-1").teamIds).toEqual([null, null]);
    enter(t, "g-A-1-1", [
      [25, 1],
      [25, 1]
    ]);
    expect(find(t, "k-1-2-1").teamIds).toEqual(["t1", null]);
  });

  it("wartet bei Gleichstand auf das Los", () => {
    const t = drawn(4, { groupCount: 2, qualifiers: 1 });
    enter(t, "g-A-1-1", [
      [20, 15],
      [15, 20]
    ]);
    expect(createView(t).groups[0]!.ties).toEqual([["t1", "t4"]]);
    expect(find(t, "k-1-2-1").teamIds[0]).toBeNull();
    t.lots[lotKey(["t1", "t4"])] = ["t4", "t1"];
    expect(find(t, "k-1-2-1").teamIds[0]).toBe("t4");
  });

  it("ändert gespielte Spiele bei einer Korrektur nicht, sondern meldet sie", () => {
    const t = drawn(16, {});
    playAll(t);
    const before = createView(t);
    const quarter = before.matches.find(m => m.match.id === "k-1-8-1")!;
    const winner = quarter.teamIds[0]!;
    const group = before.groups.find(g => g.rows[0]!.teamId === winner)!;

    // Der Gruppensieger verliert nachträglich alle Gruppenspiele.
    for (const { match, teamIds } of before.matches) {
      if (match.phase !== "group" || match.groupId !== group.groupId) continue;
      const side = teamIds.indexOf(winner);
      if (side === -1) continue;
      const set: [number, number] = side === 0 ? [0, 25] : [25, 0];
      t.results[match.id]!.sets = [set, set];
    }
    const after = createView(t);
    expect(after.conflicts).toContain("k-1-8-1");
    expect(find(t, "k-1-8-1").teamIds).toEqual(quarter.teamIds);

    // Nach dem Löschen rücken die richtigen Teams nach.
    delete t.results["k-1-8-1"];
    expect(find(t, "k-1-8-1")).toMatchObject({ conflict: false });
    expect(find(t, "k-1-8-1").teamIds).not.toContain(winner);
  });

  it("wählt die Spielweise nach Phase und Runde", () => {
    const t = drawn(16, {});
    t.stageModes.final = defaultMode("bestOf");
    const modes = new Map(
      t.draw!.matches.map(m => [m.id, matchMode(t, m).kind])
    );
    expect(modes.get("k-1-2-1")).toBe("bestOf");
    expect([...modes.values()].filter(k => k === "bestOf")).toHaveLength(1);
  });
});

describe("Dauer laut Konzept, 16 Teams auf 3 Feldern", () => {
  const minutes = (
    format: Partial<Format>,
    change?: (t: Tournament) => void
  ) => {
    const t = drawn(16, format);
    change?.(t);
    return estimateMinutes(t.draw!.matches, m => matchMode(t, m), t.courts);
  };

  it.each([
    [{ kind: "knockout", placement: "third" }, 6],
    [{ placement: "third" }, 12],
    [{ placement: "all" }, 16],
    [{ groupCount: 2, qualifiers: 2, placement: "third" }, 21],
    [{ kind: "roundRobin" }, 40]
  ] as [Partial<Format>, number][])("%j: %i Runden", (format, rounds) => {
    expect(minutes(format)).toBe(rounds * 30);
  });

  it("rechnet mit gemischten Spielweisen", () => {
    const final = (t: Tournament) => {
      t.stageModes.final = defaultMode("bestOf");
    };
    const wholeKnockout = (t: Tournament) => {
      t.knockoutMode = defaultMode("bestOf");
    };
    expect(minutes({ placement: "all" }, final)).toBeLessThanOrEqual(510);
    expect(minutes({ placement: "third" }, wholeKnockout)).toBeLessThanOrEqual(
      480
    );
  });

  it("zählt die Spiele pro Team", () => {
    const count = (n: number, format: Partial<Format>) =>
      matchesPerTeam(drawn(n, format).draw!);
    expect(count(16, { placement: "all" })).toEqual({ min: 6, max: 6 });
    expect(count(16, { placement: "third" })).toEqual({ min: 3, max: 6 });
    expect(count(16, { kind: "roundRobin" })).toEqual({ min: 15, max: 15 });
    expect(count(6, { kind: "knockout", placement: "none" })).toEqual({
      min: 1,
      max: 3
    });
  });

  it("begrenzt die Felder, weil Teams selbst pfeifen", () => {
    expect(usableCourts(3, 16)).toBe(3);
    expect(usableCourts(6, 16)).toBe(5);
    expect(usableCourts(3, 2)).toBe(1);
  });
});
