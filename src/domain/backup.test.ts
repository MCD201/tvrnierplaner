import { describe, expect, it } from "vitest";

import { BackupError, parseBackup, serializeBackup } from "./backup";
import { generatePlan } from "./plan";
import { drawn, fixedRng, playAll } from "./testing";
import type { Tournament } from "./types";
import { createTournament, defaultMode } from "./sports";

const problem = (text: string) => {
  try {
    parseBackup(text);
    return null;
  } catch (error) {
    return error instanceof BackupError ? error.problem : error;
  }
};
const broken = (change: (t: Tournament) => void) => {
  const t = drawn(8, { groupCount: 2 });
  generatePlan(t, fixedRng(), { tries: 1 });
  playAll(t);
  change(t);
  return problem(serializeBackup(t));
};

describe("Sicherung", () => {
  it("kommt unverändert zurück", () => {
    const t = drawn(16, {});
    t.stageModes.final = defaultMode("volleyball", "bestOf");
    t.lots["t1|t2"] = ["t2", "t1"];
    generatePlan(t, fixedRng(), { tries: 1 });
    playAll(t);
    expect(parseBackup(serializeBackup(t))).toEqual(t);

    const empty = createTournament("Leer", "id", "2027-01-01T00:00:00.000Z");
    expect(parseBackup(serializeBackup(empty))).toEqual(empty);
  });

  it("liest Sicherungen aus Version 1", () => {
    const t = drawn(16, {});
    playAll(t);
    const old = JSON.parse(serializeBackup(t));
    const {
      days: _d,
      planning: _p,
      plan: _l,
      notice: _n,
      ...rest
    } = old.tournament;
    for (const mode of [rest.groupMode, rest.knockoutMode])
      delete mode.setMinutes;
    old.tournament = { ...rest, schemaVersion: 1 };
    expect(parseBackup(JSON.stringify(old))).toEqual(t);
  });

  it.each([2, 3])("liest Sicherungen aus Version %i", version => {
    const t = drawn(16, {});
    t.stageModes.final = defaultMode("volleyball", "bestOf");
    generatePlan(t, fixedRng(), { tries: 1 });
    playAll(t);
    const old = JSON.parse(serializeBackup(t));
    const { pairings: _p, ...rest } = old.tournament;
    delete rest.format.wildcards;
    delete rest.format.rounds;
    for (const mode of [
      rest.groupMode,
      rest.knockoutMode,
      rest.stageModes.final
    ])
      delete mode.draws;
    if (version === 2) {
      delete rest.matchModes;
      delete rest.withdrawals;
      for (const result of Object.values<{ enteredAt?: null }>(rest.results))
        delete result.enteredAt;
    }
    old.tournament = { ...rest, schemaVersion: version };
    expect(parseBackup(JSON.stringify(old))).toEqual(t);
  });

  it("lehnt fremde Dateien ab", () => {
    for (const text of ["", "kein json", "[]", "null", '{"type":"anders"}'])
      expect(problem(text)).toBe("notABackup");
  });

  it("erkennt Dateien einer neueren App-Version", () => {
    expect(broken(t => Object.assign(t, { schemaVersion: 99 }))).toBe(
      "newerVersion"
    );
  });

  it("lehnt beschädigte Inhalte ab", () => {
    expect(broken(() => {})).toBeNull();
    const changes: ((t: Tournament) => void)[] = [
      t => t.teams.pop(),
      t => Object.assign(t, { groupMode: null }),
      t => Object.assign(t.format, { kind: "liga" }),
      t => t.draw!.matches.reverse(),
      t => t.draw!.matches.pop(),
      t => (t.results["g-A-1-1"]!.sets = [[-1, 25]]),
      t => (t.results["g-A-1-1"]!.teamIds = ["t1", "fremd"]),
      t => Object.assign(t.tableRules, { order: ["zufall"] }),
      t => (t.days = []),
      t => (t.days[0]!.to = 0),
      t => Object.assign(t.planning, { minRest: "viel" }),
      t => (t.plan!.entries["g-A-1-1"]!.court = 0),
      t => {
        t.plan!.entries["g-A-1-1"]!.referee = { kind: "team", teamId: "x" };
      }
    ];
    for (const change of changes)
      expect(broken(change), String(change)).toBe("damaged");
  });
});
