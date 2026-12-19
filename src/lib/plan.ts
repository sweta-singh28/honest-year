import type { Goal } from "./types";

/**
 * Keeps a plan realistic. Goals arrive in priority order; once a quarter's weekly
 * hours are used up, further goals are parked instead of overloading the user.
 */
export function fitToBudget(goals: Goal[], hoursPerWeek: number): { goals: Goal[]; parked: Goal[] } {
  const used = new Map<Goal["quarter"], number>();
  const kept: Goal[] = [];
  const parked: Goal[] = [];

  for (const goal of goals) {
    const total = (used.get(goal.quarter) ?? 0) + goal.weeklyHours;
    if (total <= hoursPerWeek) {
      used.set(goal.quarter, total);
      kept.push(goal);
    } else {
      parked.push(goal);
    }
  }
  return { goals: kept, parked };
}
