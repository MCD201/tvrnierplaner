import { describe, expect, it } from "vitest";

import { BackupError, parseBackup, serializeBackup } from "./backup";
import { drawn, playAll } from "./testing";
import type { Tournament } from "./types";
import { createTournament, defaultMode } from "./volleyball";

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
  playAll(t);
  change(t);
  return problem(serializeBackup(t));
};

describe("Sicherung", () => {
  it("kommt unverändert zurück", () => {
    const t = drawn(16, {});
    t.stageModes.final = defaultMode("bestOf");
    t.lots["t1|t2"] = ["t2", "t1"];
    playAll(t);
    expect(parseBackup(serializeBackup(t))).toEqual(t);

    const empty = createTournament("Leer", "id", "2027-01-01T00:00:00.000Z");
    expect(parseBackup(serializeBackup(empty))).toEqual(empty);
  });

  it("lehnt fremde Dateien ab", () => {
    for (const text of ["", "kein json", "[]", "null", '{"type":"anders"}'])
      expect(problem(text)).toBe("notABackup");
  });

  it("erkennt Dateien einer neueren App-Version", () => {
    expect(broken(t => Object.assign(t, { schemaVersion: 2 }))).toBe(
      "newerVersion"
    );
  });

  it("lehnt beschädigte Inhalte ab", () => {
    expect(broken(() => {})).toBeNull();
    const changes: ((t: Tournament) => void)[] = [
      t => t.teams.pop(),
      t => Object.assign(t, { groupMode: null }),
      t => Object.assign(t.format, { kind: "swiss" }),
      t => t.draw!.matches.reverse(),
      t => t.draw!.matches.pop(),
      t => (t.results["g-A-1-1"]!.sets = [[-1, 25]]),
      t => (t.results["g-A-1-1"]!.teamIds = ["t1", "fremd"]),
      t => Object.assign(t.tableRules, { order: ["zufall"] })
    ];
    for (const change of changes)
      expect(broken(change), String(change)).toBe("damaged");
  });
});
