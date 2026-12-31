import { plannedMatches } from "./plan";
import { bestSlots, slotKey, type Resolve } from "./slots";
import { cancelledMatches, createView } from "./view";
import type { Match, PlanEntry, Slot, TimeRange, Tournament } from "./types";

export interface Planned {
  match: Match;
  entry: PlanEntry;
}

export interface GridCell {
  /** Mehr als ein Spiel nur, wenn sie sich überschneiden */
  items: Planned[];
  /** So viele Zeilen reicht das Spiel nach unten */
  span: number;
}

export interface GridRow {
  start: number;
  /** In dieser Zeile steht eine Pause statt Spielen */
  pause: TimeRange | null;
  /** Ein Eintrag pro Feld, null: von einem Spiel darüber belegt */
  cells: (GridCell | null)[];
}

const endMinute = ({ entry }: Planned) => entry.start + entry.minutes;

/** Zeitplan eines Tages als Tabelle: Zeilen sind Anfangszeiten, Spalten Felder */
export function planGrid(
  t: Tournament,
  day: number,
  /** Zusätzliche leere Zeile nach dem letzten Spiel */
  extraRow = false
): GridRow[] {
  const planned = plannedMatches(t);
  const courts = Math.max(t.courts, ...planned.map(p => p.entry.court));
  const items = planned.filter(p => p.entry.day === day);
  const starts = new Set(items.map(p => p.entry.start));
  if (extraRow)
    starts.add(Math.max(t.days[day]?.from ?? 0, ...items.map(endMinute)));

  const pauses = (t.days[day]?.breaks ?? []).filter(
    pause =>
      !items.some(p => p.entry.start < pause.to && endMinute(p) > pause.from) &&
      !starts.has(pause.from)
  );
  const rows: GridRow[] = [
    ...[...starts].map(start => ({ start, pause: null, cells: [] })),
    ...pauses.map(pause => ({ start: pause.from, pause, cells: [] }))
  ].toSorted((a, b) => a.start - b.start);

  for (let court = 1; court <= courts; court++) {
    const onCourt = items.filter(p => p.entry.court === court);
    let cell: GridCell = { items: [], span: 0 };
    let until = -1;
    for (const row of rows) {
      if (row.pause) {
        until = -1;
        continue;
      }
      const starting = onCourt.filter(p => p.entry.start === row.start);
      if (row.start < until) {
        cell.span++;
        cell.items.push(...starting);
        row.cells.push(null);
      } else {
        cell = { items: starting, span: 1 };
        until = -1;
        row.cells.push(cell);
      }
      until = Math.max(until, ...starting.map(endMinute));
    }
  }
  return rows;
}

export interface Appearance extends Planned {
  role: "play" | "referee";
  /** Seite im Spiel, nur bei role "play" */
  side: 0 | 1 | null;
}

/** Alle Einsätze, auf die `isMine` zutrifft, in zeitlicher Reihenfolge */
function appearances(
  t: Tournament,
  isMine: (slot: Slot) => boolean
): Appearance[] {
  const cancelled = cancelledMatches(createView(t), t);
  return plannedMatches(t).flatMap(({ match, entry }): Appearance[] => {
    if (cancelled.has(match.id)) return [];
    const side = match.slots.findIndex(isMine);
    if (side >= 0)
      return [{ match, entry, role: "play", side: side === 0 ? 0 : 1 }];
    return entry.referee && isMine(entry.referee)
      ? [{ match, entry, role: "referee", side: null }]
      : [];
  });
}

export interface TeamSchedule {
  teamId: string;
  /** Einsätze, die schon feststehen */
  fixed: Appearance[];
  /** Was je nach Ausgang der bisherigen Spiele folgt */
  possible: { slot: Slot; items: Appearance[] }[];
}

export function teamSchedule(
  t: Tournament,
  teamId: string,
  resolve: Resolve
): TeamSchedule {
  const fixed = appearances(t, slot =>
    slot.kind === "team" ? slot.teamId === teamId : resolve(slot) === teamId
  );
  const lastMatch = fixed.findLast(item => item.role === "play")?.match;
  const group = t.draw?.groups.find(g => g.teamIds.includes(teamId));
  const bestRank = t.draw ? bestSlots(t.draw)[0]?.rank : undefined;
  const next: Slot[] =
    lastMatch?.phase === "knockout"
      ? [
          { kind: "winner", matchId: lastMatch.id },
          { kind: "loser", matchId: lastMatch.id }
        ]
      : group
        ? group.teamIds.map((_, i) => ({
            kind: "rank",
            groupId: group.id,
            rank: i + 1
          }))
        : [];
  return {
    teamId,
    fixed,
    possible: next
      .filter(slot => resolve(slot) === null)
      .map(slot => ({
        slot,
        // Ein Gruppendritter bekommt einen der Plätze für die besten
        items: appearances(
          t,
          other =>
            slotKey(other) === slotKey(slot) ||
            (other.kind === "best" &&
              slot.kind === "rank" &&
              slot.rank === bestRank)
        )
      }))
      .filter(({ items }) => items.length > 0)
  };
}
