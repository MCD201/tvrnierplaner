/** Eine Begegnung mit Heimrecht, Teams als Position in der Losreihenfolge */
export interface Pairing {
  round: number;
  home: number;
  away: number;
}

export const roundCount = (teams: number, legs: 1 | 2): number =>
  teams < 2 ? 0 : (teams + (teams % 2) - 1) * legs;

/**
 * Jeder gegen jeden nach dem Kreisverfahren. Das Heimrecht ist so verteilt,
 * dass Heim- und Auswärtsspiele fast immer wechseln. Die Rückrunde spiegelt
 * die Hinrunde. Runden zählen ab 0.
 */
export function pairings(teams: number, legs: 1 | 2): Pairing[] {
  const size = teams + (teams % 2);
  const last = size - 1;
  const first: Pairing[] = [];
  for (let round = 0; round < last; round++) {
    const add = (home: number, away: number) => {
      if (home < teams && away < teams) first.push({ round, home, away });
    };
    if (round % 2 === 0) add(last, round);
    else add(round, last);
    for (let k = 1; k < size / 2; k++) {
      const a = (round + k) % last;
      const b = (round - k + last) % last;
      if (k % 2 === 1) add(a, b);
      else add(b, a);
    }
  }
  if (legs === 1) return first;
  return [
    ...first,
    ...first.map(({ round, home, away }) => ({
      round: round + last,
      home: away,
      away: home
    }))
  ];
}
