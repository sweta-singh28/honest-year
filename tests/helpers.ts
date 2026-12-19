import type { Entry, Goal, Insight, Profile } from "@/lib/types";

export const profile: Profile = { subject: "person", name: "Asha", year: 2026 };

export function makeEntry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "E1",
    date: "2026-03-04",
    kind: "journal",
    source: "journal.md",
    text: "Went for a long walk.",
    amount: null,
    hours: null,
    visibility: "shareable",
    ...overrides,
  };
}

export function makeInsight(overrides: Partial<Insight> = {}): Insight {
  return {
    id: "I1",
    kind: "pattern",
    title: "Walks came after busy weeks",
    explanation: "Walks follow long meeting days.",
    evidenceIds: ["E1"],
    strength: "thin",
    strengthReason: "1 entry from 1 type of record",
    wouldChange: "Walks in quiet weeks.",
    status: "active",
    ...overrides,
  };
}

export function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    title: "Walk twice a week",
    why: "Walks helped.",
    insightIds: ["I1"],
    firstStep: "Pick two days.",
    weeklyHours: 2,
    quarter: "Q1",
    measure: "Walks per week",
    risk: "Busy weeks",
    ...overrides,
  };
}
