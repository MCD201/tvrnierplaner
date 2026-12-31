import { useI18n } from "vue-i18n";

import { checkPlan, type PlanProblem } from "@/domain/plan";
import { absolute, endOf } from "@/domain/time";
import type { Tournament } from "@/domain/types";
import { useTournamentStore } from "@/stores/tournament";

export function usePlanProblems() {
  const { t } = useI18n();
  const store = useTournamentStore();

  const numberOf = (matchId: string | undefined) =>
    store.current?.draw?.matches.find(m => m.id === matchId)?.number ?? "?";

  function problemText({ kind, matchId, otherId }: PlanProblem): string {
    const key =
      kind === "team" && otherId === matchId ? "selfReferee" : (kind as string);
    return t(`plan.problems.${key}`, {
      n: numberOf(matchId),
      other: numberOf(otherId)
    });
  }

  const check = (tournament: Tournament) =>
    checkPlan(tournament, store.view?.resolve);

  /** Was an `next` nicht passt und bisher in Ordnung war */
  function newProblems(next: Tournament): PlanProblem[] {
    const id = (p: PlanProblem) => [p.kind, p.matchId, p.otherId].join("|");
    const known = new Set(check(store.current!).map(id));
    return check(next).filter(problem => !known.has(id(problem)));
  }

  /** Zeitüberschreitungen am letzten Tag, die schon als Ganzes gemeldet sind */
  function isOvertime(tournament: Tournament, problem: PlanProblem): boolean {
    const entry = tournament.plan?.entries[problem.matchId];
    const last = tournament.days.length - 1;
    return (
      problem.kind === "outsideDay" &&
      entry !== undefined &&
      endOf(entry) > absolute(last, tournament.days[last]!.to)
    );
  }

  return { check, newProblems, problemText, isOvertime };
}
