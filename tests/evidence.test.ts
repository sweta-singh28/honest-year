import { describe, expect, it } from "vitest";
import { assess, indexEntries, validIds } from "@/lib/citations";
import { dominantYear, gradeEvidence, monthlyStats, selectForModel, weakerOf } from "@/lib/evidence";
import { fitToBudget } from "@/lib/plan";
import type { EntryKind } from "@/lib/types";
import { makeEntry, makeGoal } from "./helpers";

const entriesOf = (...kinds: EntryKind[]) => kinds.map((kind, index) => makeEntry({ id: `E${index + 1}`, kind }));

describe("monthlyStats", () => {
  it("adds up counts, spend and hours for each month of the year", () => {
    const stats = monthlyStats(
      [
        makeEntry({ date: "2026-03-04", kind: "expense", amount: 40 }),
        makeEntry({ date: "2026-03-20", kind: "expense", amount: 2.5 }),
        makeEntry({ date: "2026-03", kind: "activity", hours: 1.5 }),
        makeEntry({ date: "2025-03-04" }),
        makeEntry({ date: null }),
      ],
      2026,
    );
    expect(stats).toHaveLength(12);
    expect(stats[2]).toEqual({
      month: "2026-03",
      counts: { expense: 2, activity: 1 },
      total: 3,
      spend: 42.5,
      hours: 1.5,
    });
    expect(stats.reduce((sum, month) => sum + month.total, 0)).toBe(3);
  });
});

describe("dominantYear", () => {
  it("picks the year with the most entries", () => {
    const entries = ["2025-01-01", "2026-01-01", "2026-02", null].map((date) => makeEntry({ date }));
    expect(dominantYear(entries)).toBe(2026);
    expect(dominantYear([makeEntry({ date: null })])).toBeNull();
  });
});

describe("gradeEvidence", () => {
  it.each<[string, EntryKind[], string]>([
    ["no entries", [], "thin"],
    ["2 entries", ["journal", "expense"], "thin"],
    ["3 entries of one type", ["journal", "journal", "journal"], "moderate"],
    ["4 entries of two types", ["journal", "journal", "journal", "expense"], "moderate"],
    ["5 entries of one type", ["journal", "journal", "journal", "journal", "journal"], "moderate"],
    ["5 entries of two types", ["journal", "journal", "journal", "journal", "expense"], "strong"],
  ])("grades %s", (_, kinds, expected) => {
    expect(gradeEvidence(entriesOf(...kinds)).strength).toBe(expected);
  });

  it("explains the grade in words", () => {
    expect(gradeEvidence(entriesOf("journal")).reason).toBe("1 entry from 1 type of record");
    expect(gradeEvidence(entriesOf("journal", "expense")).reason).toBe("2 entries from 2 types of record");
  });
});

describe("weakerOf", () => {
  it("returns the weaker rating in either order", () => {
    expect(weakerOf("strong", "thin")).toBe("thin");
    expect(weakerOf("moderate", "strong")).toBe("moderate");
    expect(weakerOf("strong", "strong")).toBe("strong");
  });
});

describe("selectForModel", () => {
  it("keeps everything from the year, plus undated entries, when it fits", () => {
    const entries = [
      makeEntry({ id: "E1" }),
      makeEntry({ id: "E2", date: "2025-12-31" }),
      makeEntry({ id: "E3", date: null }),
    ];
    const { selected, omitted } = selectForModel(entries, 2026);
    expect(selected.map((entry) => entry.id)).toEqual(["E1", "E3"]);
    expect(omitted).toBe(0);
  });

  it("drops the smallest expenses first and keeps the original order", () => {
    const entries = [
      makeEntry({ id: "E1", kind: "expense", amount: 5 }),
      makeEntry({ id: "E2", kind: "expense", amount: 900 }),
      makeEntry({ id: "E3", kind: "journal" }),
      makeEntry({ id: "E4", kind: "calendar" }),
    ];
    const { selected, omitted } = selectForModel(entries, 2026, 3);
    expect(selected.map((entry) => entry.id)).toEqual(["E2", "E3", "E4"]);
    expect(omitted).toBe(1);
  });
});

describe("citations", () => {
  const index = indexEntries(entriesOf("journal", "journal", "journal", "journal", "expense"));
  const allIds = [...index.keys()];

  it("drops invented and duplicate IDs", () => {
    expect(validIds(["E1", "E99", "E1", "E2"], index)).toEqual(["E1", "E2"]);
  });

  it("caps the rating at what the evidence supports", () => {
    expect(assess(["E1"], "strong", index).strength).toBe("thin");
  });

  it("caps the rating at what the model claims", () => {
    expect(assess(allIds, "moderate", index).strength).toBe("moderate");
    expect(assess(allIds, "strong", index).strength).toBe("strong");
  });
});

describe("fitToBudget", () => {
  it("parks goals that overload a quarter and budgets each quarter separately", () => {
    const walk = makeGoal({ title: "Walk", weeklyHours: 3 });
    const course = makeGoal({ title: "Course", weeklyHours: 4 });
    const read = makeGoal({ title: "Read", weeklyHours: 2 });
    const write = makeGoal({ title: "Write", weeklyHours: 5, quarter: "Q2" });

    expect(fitToBudget([walk, course, read, write], 5)).toEqual({ goals: [walk, read, write], parked: [course] });
  });
});
