import { describe, expect, it } from "vitest";

import { parseAnyBackup, serializeLeague } from "../backup";
import { fixedRng } from "../testing";
import type { SetScore } from "../types";
import { leagueCalendar } from "./calendar";
import { leagueIssues, leagueProblems } from "./check";
import { planSeason } from "./planner";
import {
  createPlayoffs,
  hasStaleResults,
  resetPlayoffs,
  seeding,
  seedsChanged,
  settlePlayoffs,
  startPlayoffs
} from "./playoff-plan";
import {
  champion,
  playoffGames,
  playoffRounds,
  regularEnd,
  reservedWeeks
} from "./playoffs";
import { applyLeagueSport, createLeague } from "./presets";
import { statusOf } from "./status";
import { suggestDates } from "./suggest";
import type { League, PlayoffFormat } from "./types";
import { leagueTable } from "./view";

const TODAY = "2027-09-01";

/** Gespielte Hauptrunde, in der das Team mit der kleineren Nummer gewinnt */
function season(
  size: 2 | 4 | 8,
  formats: PlayoffFormat[],
  change: (l: League) => void = () => {}
): League {
  const l = createLeague("Liga", "l", "2027-01-01T00:00:00.000Z", "volleyball");
  l.from = "2027-09-06";
  l.to = "2028-05-28";
  for (let i = 0; i < 9; i++) {
    l.venues.push({
      id: `v${i}`,
      name: `Halle ${i + 1}`,
      address: "",
      fields: 1,
      blocked: []
    });
    l.teams.push({
      id: `t${i}`,
      name: `Team ${i + 1}`,
      venueId: `v${i}`,
      homeTimes: [{ weekday: i % 7, start: 19 * 60 }],
      blocked: []
    });
  }
  l.playoffs = { ...createPlayoffs(size), formats };
  change(l);
  planSeason(l, fixedRng(), { starts: 3, steps: 3000 });
  for (const f of l.fixtures!) result(l, f, f.home < f.away ? 0 : 1);
  return l;
}

const SETS: SetScore[] = [
  [25, 10],
  [25, 10],
  [25, 10]
];
const flip = (sets: SetScore[]) => sets.map(([a, b]): SetScore => [b, a]);

function result(
  l: League,
  { id, home, away }: { id: string; home: string; away: string },
  winner: 0 | 1,
  sets: SetScore[] = l.mode.kind === "goals" ? [[2, 1]] : SETS
) {
  l.results[id] = {
    sets: winner === 0 ? sets : flip(sets),
    teamIds: [home, away],
    enteredAt: null
  };
}

/** Führt eine Änderung so aus wie die App */
function change(l: League, apply: (l: League) => void) {
  const before = structuredClone(l);
  apply(l);
  settlePlayoffs(l, before, TODAY);
}
const game = (l: League, id: string) => playoffGames(l).find(g => g.id === id)!;
/** Das genannte Team gewinnt das Spiel */
const win = (l: League, id: string, teamId: string, sets?: SetScore[]) =>
  change(l, x => {
    const g = game(x, id);
    result(x, g, g.home === teamId ? 0 : 1, sets);
  });
const duel = (l: League, id: string) =>
  playoffRounds(l)
    .flat()
    .find(d => d.id === id)!;

describe("Play-offs", () => {
  it("setzt den Ersten gegen den Letzten des Feldes", () => {
    const l = season(8, ["single", "single", "single"]);
    startPlayoffs(l, TODAY);
    expect(playoffRounds(l)[0]!.map(d => d.teams)).toEqual([
      ["t0", "t7"],
      ["t3", "t4"],
      ["t1", "t6"],
      ["t2", "t5"]
    ]);
    // Die besten beiden treffen erst im Finale aufeinander
    for (const d of ["p0.0", "p0.1", "p0.2", "p0.3"])
      win(l, `${d}.0`, duel(l, d).teams[0]!);
    expect(playoffRounds(l)[1]!.map(d => d.teams)).toEqual([
      ["t0", "t3"],
      ["t1", "t2"]
    ]);
    win(l, "p1.0.0", "t3");
    win(l, "p1.1.0", "t1");
    expect(duel(l, "p2.0").teams).toEqual(["t1", "t3"]);
    expect(game(l, "p2.0.0").home).toBe("t1");
    expect(champion(l)).toBeNull();
    win(l, "p2.0.0", "t3");
    expect(champion(l)).toBe("t3");
  });

  it("hält am Saisonende Wochen frei", () => {
    const l = season(4, ["twoLegs", "bestOf3"]);
    expect(reservedWeeks(l)).toBe(5);
    expect(regularEnd(l)).toBe("2028-04-23");
    const dates = l.fixtures!.map(f => l.appointments[f.id]?.date ?? "");
    expect(dates.every(date => date <= "2028-04-23")).toBe(true);
    // Eine spielfreie Woche zählt nicht mit
    l.blocked.push({ from: "2028-05-08", to: "2028-05-14" });
    expect(regularEnd(l)).toBe("2028-04-16");
    l.to = "2027-09-20";
    expect(leagueIssues(l).map(i => i.kind)).toEqual(["noRoom"]);
  });

  for (const formats of [
    ["single", "single"],
    ["twoLegs", "bestOf5"],
    ["bestOf3", "twoLegs"]
  ] as PlayoffFormat[][])
    it(`vergibt passende Termine: ${formats.join(", ")}`, () => {
      const l = season(4, formats);
      startPlayoffs(l, TODAY);
      const last = l
        .fixtures!.map(f => l.appointments[f.id]?.date ?? "")
        .toSorted()
        .at(-1)!;
      let guard = 0;
      while (!champion(l) && guard++ < 20) {
        expect(leagueProblems(l)).toEqual([]);
        const open = playoffGames(l).filter(
          g => statusOf(l, g).kind === "open"
        );
        for (const g of open)
          expect(l.appointments[g.id]!.date > last).toBe(true);
        const [next] = open;
        for (const at of suggestDates(l, next!, TODAY))
          expect(at.date > last).toBe(true);
        win(l, next!.id, [next!.home, next!.away].toSorted()[0]!);
      }
      expect(champion(l)).toBe("t0");
      expect(hasStaleResults(l)).toBe(false);
    });

  it("wechselt in der Serie das Heimrecht und lässt Überzähliges entfallen", () => {
    const l = season(2, ["bestOf5"]);
    startPlayoffs(l, TODAY);
    expect(playoffGames(l).map(g => g.home)).toEqual([
      "t0",
      "t1",
      "t0",
      "t1",
      "t0"
    ]);
    expect(playoffGames(l).map(g => g.playoff.conditional)).toEqual([
      false,
      false,
      false,
      true,
      true
    ]);
    win(l, "p0.0.0", "t0");
    win(l, "p0.0.1", "t1");
    win(l, "p0.0.2", "t0");
    expect(champion(l)).toBeNull();
    win(l, "p0.0.3", "t0");
    expect(duel(l, "p0.0")).toMatchObject({ score: [3, 1], winner: "t0" });
    expect(statusOf(l, game(l, "p0.0.4")).kind).toBe("void");
    expect(leagueProblems(l)).toEqual([]);
  });

  it("addiert Tore aus Hin- und Rückspiel", () => {
    const l = season(2, ["twoLegs"], x => applyLeagueSport(x, "handball"));
    startPlayoffs(l, TODAY);
    expect(playoffGames(l).map(g => g.home)).toEqual(["t1", "t0"]);
    win(l, "p0.0.0", "t1", [[30, 25]]);
    expect(champion(l)).toBeNull();
    win(l, "p0.0.1", "t0", [[28, 24]]);
    expect(duel(l, "p0.0")).toMatchObject({
      score: [53, 54],
      winner: "t1",
      isTied: false
    });
    win(l, "p0.0.1", "t0", [[28, 23]]);
    expect(duel(l, "p0.0")).toMatchObject({ isTied: true, winner: null });
    change(l, x => (x.playoffs!.deciders["p0.0"] = [4, 3]));
    expect(champion(l)).toBe("t0");
    // Ohne Gleichstand gilt die Entscheidung nicht mehr
    win(l, "p0.0.1", "t0", [[28, 24]]);
    expect(l.playoffs!.deciders).toEqual({});
    expect(champion(l)).toBe("t1");
  });

  it("vergleicht bei Satzsportarten die Tabellenpunkte", () => {
    const l = season(2, ["twoLegs"]);
    startPlayoffs(l, TODAY);
    win(l, "p0.0.0", "t1");
    win(l, "p0.0.1", "t0", [
      [25, 10],
      [10, 25],
      [10, 25],
      [25, 10],
      [15, 10]
    ]);
    expect(duel(l, "p0.0")).toMatchObject({ score: [2, 4], winner: "t1" });
    win(l, "p0.0.1", "t0");
    expect(duel(l, "p0.0")).toMatchObject({ score: [3, 3], isTied: true });
  });

  it("erkennt Änderungen, die spätere Ergebnisse ungültig machen", () => {
    const l = season(4, ["single", "single"]);
    startPlayoffs(l, TODAY);
    win(l, "p0.0.0", "t0");
    win(l, "p0.1.0", "t1");
    const date = l.appointments["p1.0.0"];
    expect(date).toBeDefined();
    // Solange das Finale nicht gespielt ist, entsteht nur eine neue Paarung
    const swapped = structuredClone(l);
    win(swapped, "p0.0.0", "t3");
    expect(duel(swapped, "p1.0").teams).toEqual(["t1", "t3"]);
    expect(hasStaleResults(swapped)).toBe(false);
    expect(leagueProblems(swapped)).toEqual([]);

    win(l, "p1.0.0", "t0");
    const typo = structuredClone(l);
    win(typo, "p0.0.0", "t0", [
      [25, 11],
      [25, 11],
      [25, 11]
    ]);
    expect(hasStaleResults(typo)).toBe(false);
    win(l, "p0.0.0", "t3");
    expect(hasStaleResults(l)).toBe(true);
    expect(() => parseAnyBackup(serializeLeague(l))).toThrow();
  });

  it("lässt nach einem Rückzug den Gegner weiterkommen", () => {
    const l = season(4, ["twoLegs", "bestOf3"]);
    startPlayoffs(l, TODAY);
    win(l, "p0.0.0", "t0");
    change(l, x => (x.withdrawals.t0 = "lost"));
    expect(duel(l, "p0.0").winner).toBe("t3");
    expect(statusOf(l, game(l, "p0.0.0")).kind).toBe("played");
    expect(statusOf(l, game(l, "p0.0.1")).kind).toBe("void");
    expect(hasStaleResults(l)).toBe(false);
    change(l, x => (x.withdrawals.t3 = "lost"));
    change(l, x => {
      x.withdrawals.t1 = "lost";
    });
    expect(duel(l, "p0.1").winner).toBe("t2");
    expect(champion(l)).toBe("t2");
  });

  it("holt fehlende Termine nach, wenn die Saison länger wird", () => {
    const l = season(2, ["bestOf5"]);
    l.to = l
      .fixtures!.map(f => l.appointments[f.id]!.date)
      .toSorted()
      .at(-1)!;
    startPlayoffs(l, TODAY);
    expect(leagueProblems(l).map(p => p.kind)).toEqual(
      Array.from({ length: 5 }, () => "noDate")
    );
    change(l, x => (x.to = "2028-06-30"));
    expect(leagueProblems(l)).toEqual([]);
  });

  it("legt das Finale hinter die Halbfinals", () => {
    const l = season(4, ["twoLegs", "bestOf3"]);
    startPlayoffs(l, TODAY);
    for (const g of playoffGames(l))
      win(
        l,
        g.id,
        ["t0", "t1"].find(id => g.home === id || g.away === id)!
      );
    const dates = (round: number) =>
      playoffRounds(l)
        [round]!.flatMap(d => d.games)
        .map(g => l.appointments[g.id]!.date)
        .toSorted();
    expect(dates(1)[0]! > dates(0).at(-1)!).toBe(true);
    l.appointments["p1.0.0"] = { date: dates(0)[0]!, start: 600 };
    expect(leagueProblems(l).map(p => p.kind)).toContain("wrongOrder");
  });

  it("wertet kampflos", () => {
    const l = season(2, ["bestOf3"]);
    startPlayoffs(l, TODAY);
    change(l, x => (x.forfeits["p0.0.0"] = "t1"));
    expect(duel(l, "p0.0").score).toEqual([0, 1]);
  });

  it("prüft Gleichstände, Teilnehmerzahl und spätere Tabellenänderungen", () => {
    const l = season(4, ["single", "single"]);
    expect(seeding(l, 4)).toEqual({
      teamIds: ["t0", "t1", "t2", "t3"],
      open: 0,
      problem: null
    });
    startPlayoffs(l, TODAY);
    expect(seedsChanged(l)).toBe(false);
    l.penalties.push({ id: "1", teamId: "t0", points: 20, reason: "" });
    expect(seedsChanged(l)).toBe(true);
    resetPlayoffs(l);
    expect(playoffGames(l)).toEqual([]);
    expect(Object.keys(l.appointments).some(id => id[0] === "p")).toBe(false);
    l.results = {};
    l.penalties = [];
    expect(seeding(l, 4)).toMatchObject({ open: 72, problem: "tie" });
    for (const id of ["t1", "t2", "t3", "t4", "t5", "t6"])
      l.withdrawals[id] = "void";
    expect(seeding(l, 4).problem).toBe("tooFewTeams");
  });

  it("zählt Play-offs nicht in der Tabelle, aber im Kalender", () => {
    const l = season(2, ["bestOf3"]);
    const table = leagueTable(l);
    startPlayoffs(l, TODAY);
    win(l, "p0.0.0", "t1");
    expect(leagueTable(l)).toEqual(table);
    const text = leagueCalendar(l, "t0", new Date("2027-08-01T10:00:00Z"));
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(16 + 3);
    expect(text.match(/TENTATIVE/g)).toHaveLength(1);
    expect(parseAnyBackup(serializeLeague(l)).data).toEqual(l);
  });

  it("behält beim Ändern der Größe die Austragung der letzten Runden", () => {
    const old: League["playoffs"] = {
      ...createPlayoffs(4),
      formats: ["twoLegs", "bestOf5"]
    };
    expect(createPlayoffs(8, old).formats).toEqual([
      "single",
      "twoLegs",
      "bestOf5"
    ]);
    expect(createPlayoffs(2, old).formats).toEqual(["bestOf5"]);
  });
});
