import { describe, expect, it } from "vitest";

import { BackupError, parseAnyBackup, serializeLeague } from "../backup";
import { fixedRng } from "../testing";
import { SPORTS, type SetScore } from "../types";
import {
  leagueIssues,
  leagueProblems,
  searchDates,
  summarizeSeason
} from "./check";
import { leagueCalendar } from "./calendar";
import { dayNumber, isoDate, weekdayOf, weekOf } from "./dates";
import { pairings, roundCount } from "./fixtures";
import { forecast, planSeason } from "./planner";
import { applyLeagueSport, createLeague } from "./presets";
import { progressOf, statusOf, withdrawalFacts } from "./status";
import { suggestDates } from "./suggest";
import type { League } from "./types";
import { idleTeams, leagueTable, nextLeagueNotice } from "./view";

/** Jedes Team mit eigener Halle und einer Heimzeit, Saison von 30 Wochen */
function league(teams: number, change: (l: League) => void = () => {}): League {
  const l = createLeague("Liga", "l", "2027-01-01T00:00:00.000Z", "volleyball");
  l.from = "2027-09-06";
  l.to = "2028-04-02";
  for (let i = 0; i < teams; i++) {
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
  change(l);
  return l;
}
const plan = (l: League, steps = 15_000) => {
  planSeason(l, fixedRng(), { starts: 10, steps });
  return l;
};
const play = (l: League, id: string, sets: SetScore[]) => {
  const { home, away } = l.fixtures!.find(f => f.id === id)!;
  l.results[id] = { sets, teamIds: [home, away], enteredAt: null };
};

describe("Kalender", () => {
  it("rechnet Tage, Wochentage und Wochen", () => {
    expect(isoDate(dayNumber("2028-02-29"))).toBe("2028-02-29");
    expect(weekdayOf(dayNumber("2027-09-06"))).toBe(0);
    expect(weekdayOf(dayNumber("2027-09-12"))).toBe(6);
    expect(weekOf(dayNumber("2027-09-12"))).toBe(
      weekOf(dayNumber("2027-09-06"))
    );
    // Über die Zeitumstellung hinweg
    expect(dayNumber("2027-11-01") - dayNumber("2027-10-30")).toBe(2);
  });
});

describe("Paarungen", () => {
  for (const teams of [2, 3, 5, 8, 11, 12])
    for (const legs of [1, 2] as const)
      it(`${teams} Teams, ${legs} Runden`, () => {
        const list = pairings(teams, legs);
        expect(list).toHaveLength((teams * (teams - 1) * legs) / 2);
        const seen = new Set<string>();
        const perRound = new Set<string>();
        for (const { round, home, away } of list) {
          expect(round).toBeLessThan(roundCount(teams, legs));
          seen.add(
            legs === 2
              ? `${home}-${away}`
              : [home, away].toSorted((a, b) => a - b).join("-")
          );
          for (const team of [home, away]) {
            expect(perRound.has(`${round}:${team}`)).toBe(false);
            perRound.add(`${round}:${team}`);
          }
        }
        expect(seen.size).toBe(list.length);
      });
});

describe("Terminplan", () => {
  for (const teams of [2, 5, 8, 12])
    it(`plant ${teams} Teams mit Rückrunde ohne Verstoß`, () => {
      const l = plan(league(teams));
      expect(l.fixtures).toHaveLength(teams * (teams - 1));
      expect(leagueProblems(l)).toEqual([]);
      const summary = summarizeSeason(l)!;
      expect(summary.doubleWeeks).toBe(0);
      expect(summary.longestRun).toBeLessThanOrEqual(3);
      for (const f of l.fixtures!) {
        const home = l.teams.find(t => t.id === f.home)!;
        const { date, start } = l.appointments[f.id]!;
        expect(home.homeTimes).toContainEqual({
          weekday: weekdayOf(dayNumber(date)),
          start
        });
      }
    });

  it("gibt jedem Team in jeder Begegnung einmal Heimrecht", () => {
    const l = plan(league(8));
    expect(new Set(l.fixtures!.map(f => `${f.home}-${f.away}`)).size).toBe(56);
  });

  it("verteilt das Heimrecht ohne Rückrunde gerecht", () => {
    const l = plan(league(9, x => (x.legs = 1)));
    expect(leagueProblems(l)).toEqual([]);
    for (const { id } of l.teams)
      expect(l.fixtures!.filter(f => f.home === id)).toHaveLength(4);
    expect(idleTeams(l, 1)).toHaveLength(1);
  });

  it("hält Sperrtermine von Liga, Halle und Teams ein", () => {
    const l = plan(
      league(8, x => {
        x.blocked.push({ from: "2027-12-20", to: "2028-01-09" });
        x.venues[0]!.blocked.push({ from: "2027-10-01", to: "2027-10-31" });
        x.teams[3]!.blocked.push({ from: "2028-02-07", to: "2028-02-20" });
      })
    );
    expect(leagueProblems(l)).toEqual([]);
    const dates = Object.values(l.appointments).map(a => a.date);
    expect(dates.some(d => d >= "2027-12-20" && d <= "2028-01-09")).toBe(false);
  });

  it("trennt Heimspiele in einer geteilten Halle", () => {
    const l = plan(
      league(8, x => {
        for (const team of x.teams.slice(0, 4)) {
          team.venueId = "v0";
          team.homeTimes = [{ weekday: 2, start: 19 * 60 }];
        }
      })
    );
    expect(leagueProblems(l)).toEqual([]);
  });

  it("lässt Spiele offen, statt Regeln zu brechen", () => {
    const l = plan(league(6, x => (x.to = "2027-10-03")));
    const problems = leagueProblems(l);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.every(p => p.kind === "noDate")).toBe(true);
    const open = l.fixtures!.find(f => !l.appointments[f.id])!;
    const { total, blocked, taken } = searchDates(l, open);
    expect(total).toBe(4);
    expect(blocked + taken).toBe(total);
  });

  it("nennt Wochenbedarf und vorhandene Wochen", () => {
    expect(forecast(league(8))).toEqual({
      rounds: 14,
      weeks: 30,
      fullVenues: []
    });
  });

  it("nennt Hallen, die nicht reichen", () => {
    const l = league(6, x => {
      for (const team of x.teams) {
        team.venueId = "v0";
        team.homeTimes = [{ weekday: 2, start: 19 * 60 }];
      }
      x.to = "2028-01-02";
    });
    const full = { venueId: "v0", needed: 30, available: 17 };
    expect(forecast(l).fullVenues).toEqual([full]);
    plan(l);
    expect(leagueProblems(l)).toHaveLength(13);
    l.venues[0]!.fields = 2;
    expect(forecast(l).fullVenues).toEqual([]);
    // Zwei Spiele nacheinander am selben Abend
    l.venues[0]!.fields = 1;
    l.teams[0]!.homeTimes.push({ weekday: 2, start: 16 * 60 });
    expect(forecast(l).fullVenues).toEqual([]);
  });

  it("kommt ohne jeden möglichen Termin zurecht", () => {
    const l = plan(
      league(4, x => x.blocked.push({ from: "2027-01-01", to: "2029-01-01" }))
    );
    expect(l.fixtures).toHaveLength(12);
    expect(l.appointments).toEqual({});
  });
});

describe("Prüfung", () => {
  it("meldet fehlende Angaben", () => {
    const l = league(3);
    expect(leagueIssues(l)).toEqual([]);
    l.teams[0]!.venueId = null;
    l.teams[1]!.homeTimes = [];
    l.teams[2]!.name = " team 1";
    l.from = null;
    expect(leagueIssues(l).map(i => i.kind)).toEqual([
      "noSeason",
      "sameName",
      "noVenue",
      "noHomeTime"
    ]);
  });

  it("findet jede Verletzung nach einer Änderung von Hand", () => {
    const l = plan(league(4));
    const [a, b] = l.fixtures!;
    const at = l.appointments[a!.id]!;
    const kinds = () =>
      leagueProblems(l)
        .filter(p => p.fixtureId === a!.id)
        .map(p => p.kind);

    l.appointments[a!.id] = { ...at, date: "2029-01-01" };
    expect(kinds()).toEqual(["outsideSeason"]);
    l.appointments[a!.id] = at;
    l.teams
      .find(t => t.id === a!.away)!
      .blocked.push({
        from: at.date,
        to: at.date
      });
    expect(kinds()).toEqual(["awayBlocked"]);
    for (const team of l.teams) {
      team.venueId = "v0";
      team.blocked = [];
    }
    l.appointments[b!.id] = { date: at.date, start: at.start + 149 };
    expect(kinds()).toEqual(["venueFull"]);
    l.appointments[b!.id] = { date: at.date, start: at.start + 150 };
    expect(kinds()).toEqual([]);
    play(l, a!.id, [[25, 1]]);
    delete l.appointments[a!.id];
    expect(kinds()).toEqual([]);
  });
});

describe("Tabelle und Sicherung", () => {
  it("rechnet mit den Regeln der Sportart", () => {
    const l = plan(league(4), 100);
    const [f] = l.fixtures!;
    play(l, f!.id, [
      [25, 20],
      [25, 20],
      [20, 25],
      [20, 25],
      [15, 10]
    ]);
    const table = leagueTable(l);
    expect(table.rows.find(r => r.teamId === f!.home)!.points).toBe(2);
    expect(table.rows.find(r => r.teamId === f!.away)!.points).toBe(1);
    expect(table.complete).toBe(false);
  });

  it("wertet ein Remis im Mannschaftskampf", () => {
    const l = plan(league(4), 100);
    applyLeagueSport(l, "badminton");
    play(l, l.fixtures![0]!.id, [[4, 4]]);
    expect(leagueTable(l).rows.map(r => r.points)).toEqual([1, 1, 0, 0]);
  });

  it("kommt für jede Sportart unverändert zurück", () => {
    for (const sport of SPORTS) {
      const l = plan(league(4), 100);
      applyLeagueSport(l, sport);
      l.blocked.push({ from: "2027-12-20", to: "2028-01-09" });
      play(l, l.fixtures![0]!.id, [[2, 1]]);
      expect(parseAnyBackup(serializeLeague(l))).toEqual({
        kind: "league",
        data: l
      });
    }
  });

  it("lehnt beschädigte und neuere Dateien ab", () => {
    const problem = (change: (l: League) => void) => {
      const l = plan(league(4), 100);
      change(l);
      try {
        parseAnyBackup(serializeLeague(l));
        return null;
      } catch (error) {
        return error instanceof BackupError ? error.problem : error;
      }
    };
    expect(problem(l => (l.schemaVersion = 4 as 3))).toBe("newerVersion");
    expect(problem(l => (l.withdrawals.x = "void"))).toBe("damaged");
    expect(
      problem(l => {
        const { id, home, away } = l.fixtures![0]!;
        l.forfeits[id] = l.teams.find(t => t.id !== home && t.id !== away)!.id;
      })
    ).toBe("damaged");
    expect(problem(l => (l.teams[0]!.venueId = "x"))).toBe("damaged");
    expect(problem(l => (l.fixtures![0]!.home = "x"))).toBe("damaged");
    expect(problem(l => (l.from = "2027-13-01"))).toBe("damaged");
    expect(
      problem(l => (l.appointments.x = { date: "2027-10-10", start: 0 }))
    ).toBe("damaged");
  });

  it("vergibt nur nach Änderungen eine neue Nummer", () => {
    const l = plan(league(4), 100);
    l.notice = nextLeagueNotice(l, "a");
    expect(l.notice.revision).toBe(1);
    play(l, l.fixtures![0]!.id, [[25, 1]]);
    expect(nextLeagueNotice(l, "b")).toBe(l.notice);
    l.appointments[l.fixtures![1]!.id] = { date: "2027-10-10", start: 600 };
    expect(nextLeagueNotice(l, "b").revision).toBe(2);
  });
});

describe("Saisonbetrieb", () => {
  const ofTeam = (l: League, id: string) =>
    l.fixtures!.filter(f => f.home === id || f.away === id);
  const row = (l: League, id: string) =>
    leagueTable(l).rows.find(r => r.teamId === id)!;

  it("schlägt nur Termine vor, die passen", () => {
    const l = plan(league(8));
    for (const fixture of l.fixtures!.slice(0, 10)) {
      const old = l.appointments[fixture.id]!;
      const dates = suggestDates(l, fixture, "2027-09-20");
      expect(dates.length).toBeGreaterThan(0);
      for (const { date, start } of dates) {
        expect(date >= "2027-09-20").toBe(true);
        expect({ date, start }).not.toEqual(old);
        l.appointments[fixture.id] = { date, start };
        expect(leagueProblems(l)).toEqual([]);
      }
      l.appointments[fixture.id] = old;
    }
  });

  it("nennt Nachteile eines Vorschlags", () => {
    const l = league(3, x => {
      x.to = "2027-09-19";
      x.fixtures = [
        { id: "a", number: 1, round: 1, home: "t0", away: "t1" },
        { id: "b", number: 2, round: 2, home: "t2", away: "t0" }
      ];
      x.appointments = { b: { date: "2027-09-08", start: 1140 } };
    });
    expect(suggestDates(l, l.fixtures![0]!, "2027-01-01")).toEqual([
      {
        date: "2027-09-06",
        start: 1140,
        sameWeek: ["t0"],
        shortRest: ["t0"]
      },
      { date: "2027-09-13", start: 1140, sameWeek: [], shortRest: [] }
    ]);
    expect(suggestDates(l, l.fixtures![0]!, "2027-09-14")).toEqual([]);
  });

  it("wertet kampflos mit dem Ergebnis der Sportart", () => {
    const l = plan(league(4), 100);
    const { id, home, away } = l.fixtures![0]!;
    l.forfeits[id] = away;
    expect(row(l, away)).toMatchObject({ points: 3, setsWon: 3, ballsWon: 75 });
    expect(row(l, home)).toMatchObject({ points: 0, losses: 1, ballsLost: 75 });
    applyLeagueSport(l, "tableTennis");
    expect(row(l, away)).toMatchObject({ points: 2, ballsWon: 9 });
    expect(progressOf(l)).toEqual({ played: 1, total: 12 });
  });

  it("zieht Punkte ab, auch unter null", () => {
    const l = plan(league(4), 100);
    l.penalties.push(
      { id: "1", teamId: "t1", points: 2, reason: "" },
      { id: "2", teamId: "t1", points: 1, reason: "" }
    );
    expect(row(l, "t1")).toMatchObject({ points: -3, rank: 4 });
  });

  it("streicht bei einem frühen Rückzug alle Spiele des Teams", () => {
    const l = plan(league(4), 100);
    const own = ofTeam(l, "t0");
    play(l, own[0]!.id, [[25, 1]]);
    expect(withdrawalFacts(l, "t0")).toEqual({
      played: 1,
      total: 6,
      suggestion: "void"
    });
    l.withdrawals.t0 = "void";
    expect(own.every(f => statusOf(l, f).kind === "void")).toBe(true);
    expect(progressOf(l)).toEqual({ played: 0, total: 6 });
    expect(leagueTable(l).rows.map(r => r.points)).toEqual([0, 0, 0, 0]);
    expect(row(l, "t0").rank).toBe(4);
    expect(idleTeams(l, 1)).toHaveLength(1);
    expect(idleTeams(l, 1)).not.toContain("t0");
  });

  it("wertet nach einem späten Rückzug nur die offenen Spiele", () => {
    const l = plan(league(4), 100);
    const own = ofTeam(l, "t0");
    for (const f of own.slice(0, 3))
      play(l, f.id, f.home === "t0" ? [[25, 1]] : [[1, 25]]);
    expect(withdrawalFacts(l, "t0").suggestion).toBe("lost");
    l.withdrawals.t0 = "lost";
    expect(row(l, "t0")).toMatchObject({ wins: 3, losses: 3, rank: 4 });
    // Zwischen zwei zurückgezogenen Teams gewinnt niemand
    l.withdrawals.t1 = "lost";
    const between = own.filter(f => [f.home, f.away].includes("t1"));
    for (const f of between)
      expect(statusOf(l, f).kind).toBe(l.results[f.id] ? "played" : "void");
  });

  it("gibt die Termine zurückgezogener Teams frei", () => {
    const l = plan(league(4), 100);
    const [a] = ofTeam(l, "t0");
    const b = l.fixtures!.find(f => f.home !== "t0" && f.away !== "t0")!;
    for (const team of l.teams) team.venueId = "v0";
    l.appointments = {
      [a!.id]: { date: "2027-10-10", start: 600 },
      [b.id]: { date: "2027-10-10", start: 600 }
    };
    const clashes = () =>
      leagueProblems(l).filter(p => p.fixtureId === b.id).length;
    expect(clashes()).toBeGreaterThan(0);
    l.withdrawals.t0 = "lost";
    expect(clashes()).toBe(0);
  });

  it("trennt Heim- und Auswärtstabelle", () => {
    const l = plan(league(4), 100);
    for (const f of l.fixtures!) play(l, f.id, [[25, 1]]);
    l.penalties.push({ id: "1", teamId: "t1", points: 1, reason: "" });
    const home = leagueTable(l, { side: "home" });
    const away = leagueTable(l, { side: "away" });
    expect(home.rows.map(r => [r.played, r.wins, r.rank])).toEqual(
      Array.from({ length: 4 }, () => [3, 3, 1])
    );
    expect(away.rows.map(r => [r.played, r.losses])).toEqual(
      Array.from({ length: 4 }, () => [3, 3])
    );
    expect(home.ties).toEqual([]);
  });

  it("zeigt den Stand nach einem Spieltag", () => {
    const l = plan(league(4), 100);
    for (const f of l.fixtures!) play(l, f.id, [[25, 1]]);
    const table = leagueTable(l, { until: 2 });
    expect(table.rows.map(r => r.played)).toEqual([2, 2, 2, 2]);
    expect(table).toMatchObject({ played: 4, total: 4 });
  });

  it("übernimmt Ligen der ersten Version", () => {
    const l = plan(league(4), 100);
    const { moved, forfeits, penalties, withdrawals, playoffs, ...old } = l;
    expect(playoffs).toBeNull();
    const file = JSON.parse(serializeLeague(l));
    file.league = { ...old, schemaVersion: 1 };
    expect(parseAnyBackup(JSON.stringify(file)).data).toEqual(l);
    expect([moved, forfeits, penalties, withdrawals]).toEqual([{}, {}, [], {}]);
  });

  it("schreibt eine Kalenderdatei", () => {
    const l = plan(league(4), 100);
    l.venues[0]!.name = "Halle, Nord; am sehr langen Weg hinter der Brücke";
    l.venues[0]!.address = "Straße 1";
    const now = new Date("2027-08-01T10:00:00Z");
    const text = leagueCalendar(l, "t0", now);
    const bytes = text.split("\r\n").map(x => new TextEncoder().encode(x));
    expect(Math.max(...bytes.map(x => x.length))).toBeLessThanOrEqual(75);
    const plain = text.replaceAll("\r\n ", "");
    const dated = ofTeam(l, "t0").filter(f => l.appointments[f.id]);
    expect(plain.match(/BEGIN:VEVENT/g)).toHaveLength(dated.length);
    expect(plain).toContain("LOCATION:Halle\\, Nord\\; am sehr");
    const [first] = dated;
    const at = l.appointments[first!.id]!;
    const start = new Date(`${at.date}T19:00`).toISOString();
    expect(plain).toContain(
      `DTSTART:${start.slice(0, 19).replace(/[-:]/g, "")}Z`
    );
    l.withdrawals.t0 = "void";
    expect(leagueCalendar(l, null, now).match(/CANCELLED/g)).toHaveLength(
      dated.length
    );
  });
});
