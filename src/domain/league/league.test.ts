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
import { dayNumber, isoDate, weekdayOf, weekOf } from "./dates";
import { pairings, roundCount } from "./fixtures";
import { forecast, planSeason } from "./planner";
import { applyLeagueSport, createLeague } from "./presets";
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
    expect(problem(l => (l.schemaVersion = 2 as 1))).toBe("newerVersion");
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
