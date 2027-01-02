import { venueOf } from "./check";
import { allFixtures } from "./playoffs";
import { needsDate } from "./status";
import type { League } from "./types";

const escape = (text: string) =>
  text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Zeilen dürfen höchstens 75 Bytes lang sein, Folgezeilen beginnen mit Leerzeichen */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const lines = [""];
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      lines.push(" ");
      bytes = 1;
    }
    lines[lines.length - 1] += char;
    bytes += size;
  }
  return lines.join("\r\n");
}

/** 20270907T173000Z */
const stamp = (at: Date) => at.toISOString().replace(/[-:]|\.\d+/g, "");

/**
 * Kalenderdatei (iCalendar) für ein Team oder mit null für die ganze Liga.
 *
 * Kennungen bleiben gleich und die Nummer steigt, damit ein erneutes Einlesen
 * verlegte Spiele verschiebt. Entfallene Spiele stehen als abgesagt darin.
 */
export function leagueCalendar(
  l: League,
  teamId: string | null,
  now: Date
): string {
  const teamName = (id: string) => l.teams.find(t => t.id === id)!.name;
  const sequence = Math.floor((now.getTime() - Date.UTC(2020, 0)) / 1000);
  const title = teamId ? `${teamName(teamId)}, ${l.name}` : l.name;
  const events = allFixtures(l).flatMap(fixture => {
    const { id, home, away } = fixture;
    const at = l.appointments[id];
    const isOptional = fixture.playoff?.conditional && !l.results[id];
    if (!at || (teamId && home !== teamId && away !== teamId)) return [];
    // Uhrzeiten gelten am Ort des Browsers und stehen als Weltzeit in der Datei
    const start = new Date(`${at.date}T00:00`);
    start.setHours(0, at.start);
    const end = new Date(start.getTime() + l.mode.minutes * 60_000);
    const venue = venueOf(l, fixture);
    const location = [venue?.name, venue?.address].filter(Boolean).join(", ");
    return [
      "BEGIN:VEVENT",
      `UID:${escape(`${l.id}-${id}@tvrnierplaner`)}`,
      `DTSTAMP:${stamp(now)}`,
      `SEQUENCE:${sequence}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${escape(`${teamName(home)} – ${teamName(away)}`)}`,
      ...(location ? [`LOCATION:${escape(location)}`] : []),
      `DESCRIPTION:${escape(l.name)}`,
      `STATUS:${needsDate(l, fixture) ? (isOptional ? "TENTATIVE" : "CONFIRMED") : "CANCELLED"}`,
      "END:VEVENT"
    ];
  });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TVRnierplaner//Liga//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escape(title)}`,
    ...events,
    "END:VCALENDAR",
    ""
  ]
    .map(fold)
    .join("\r\n");
}
