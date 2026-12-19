import { beforeEach, describe, expect, it, vi } from "vitest";
import { analyze, ask, buildPlan, challenge, writeStory } from "@/server/analyst";
import { generateStructured } from "@/server/gemini";
import { makeEntry, makeGoal, makeInsight, profile } from "./helpers";

vi.mock("@/server/gemini", () => ({ generateStructured: vi.fn() }));

const gemini = vi.mocked(generateStructured);
const entries = [
  makeEntry({ id: "E1" }),
  makeEntry({ id: "E2", kind: "calendar" }),
  makeEntry({ id: "E3", text: "Uncited entry." }),
];

beforeEach(() => {
  gemini.mockReset();
});

describe("analyze", () => {
  const draft = {
    kind: "pattern",
    title: "Walks came after busy weeks",
    explanation: "Walks follow long days.",
    confidence: "strong",
    wouldChange: "Walks in quiet weeks.",
  };

  it("drops insights whose citations are all invented and renumbers the rest", async () => {
    gemini.mockResolvedValue({
      headline: "A busy year",
      insights: [
        { ...draft, evidenceIds: ["E98", "E99"] },
        { ...draft, evidenceIds: ["E1", "E99", "E1", "E2"] },
      ],
      gaps: ["No records for June."],
    });

    const analysis = await analyze({ profile, entries });

    expect(analysis.insights).toHaveLength(1);
    expect(analysis.insights[0]).toMatchObject({ id: "I1", evidenceIds: ["E1", "E2"], status: "active" });
    expect(analysis.gaps).toEqual(["No records for June."]);
  });

  it("does not take the model's word for how strong the evidence is", async () => {
    gemini.mockResolvedValue({ headline: "", insights: [{ ...draft, evidenceIds: ["E1"] }], gaps: [] });
    const { insights } = await analyze({ profile, entries });
    expect(insights[0]).toMatchObject({ strength: "thin", strengthReason: "1 entry from 1 type of record" });
    expect(insights[0]).not.toHaveProperty("confidence");
  });
});

describe("ask", () => {
  it("lists points without a valid citation as unsupported", async () => {
    gemini.mockResolvedValue({
      answer: "Mostly in March.",
      points: [
        { claim: "You walked in March.", evidenceIds: ["E1", "E99"] },
        { claim: "You felt calmer.", evidenceIds: [] },
        { claim: "You slept better.", evidenceIds: ["E99"] },
      ],
      confidence: "strong",
      missing: "Sleep records.",
    });

    const answer = await ask({ profile, entries, insights: [], question: "When did I walk?", history: [] });

    expect(answer.points).toEqual([{ claim: "You walked in March.", evidenceIds: ["E1"] }]);
    expect(answer.unsupported).toEqual(["You felt calmer.", "You slept better."]);
    expect(answer.strength).toBe("thin");
  });
});

describe("challenge", () => {
  const insight = makeInsight({ evidenceIds: ["E1"] });
  const note = makeEntry({ id: "N1", kind: "note", text: "I walk because of my dog." });
  const request = { profile, entries: [...entries, note], insight, noteId: "N1" };
  const reply = {
    reply: "Thanks, that helps.",
    title: "Walks are for the dog",
    explanation: "The dog needs them.",
    evidenceIds: ["E1", "N1", "E99"],
    confidence: "moderate",
    wouldChange: "Walks without the dog.",
  };

  it("leaves an upheld insight unchanged", async () => {
    gemini.mockResolvedValue({ ...reply, verdict: "upheld" });
    expect(await challenge(request)).toEqual({ verdict: "upheld", reply: reply.reply, insight });
  });

  it("rewrites a revised insight using only real citations", async () => {
    gemini.mockResolvedValue({ ...reply, verdict: "revised" });
    const result = await challenge(request);
    expect(result.insight).toMatchObject({
      id: "I1",
      title: "Walks are for the dog",
      evidenceIds: ["E1", "N1"],
      strength: "thin",
      status: "revised",
    });
  });

  it("never leaves a revised insight without evidence", async () => {
    gemini.mockResolvedValue({ ...reply, verdict: "revised", evidenceIds: ["E99"] });
    const { insight: revised } = await challenge(request);
    expect(revised.evidenceIds).not.toEqual([]);
  });

  it("dismisses a withdrawn insight", async () => {
    gemini.mockResolvedValue({ ...reply, verdict: "withdrawn" });
    expect((await challenge(request)).insight).toEqual({ ...insight, status: "dismissed" });
  });
});

describe("buildPlan", () => {
  const insights = [
    makeInsight({ id: "I1", evidenceIds: ["E1"] }),
    makeInsight({ id: "I2", evidenceIds: ["E3"], title: "Dismissed idea", status: "dismissed" }),
  ];
  const request = { profile, entries, insights, hoursPerWeek: 4, focus: "" };

  it("parks goals over the weekly budget and drops unknown or dismissed insight IDs", async () => {
    gemini.mockResolvedValue({
      summary: "Keep it small.",
      goals: [
        makeGoal({ title: "Walk", weeklyHours: 3, insightIds: ["I1", "I2", "I9", "I1"] }),
        makeGoal({ title: "Course", weeklyHours: 2 }),
      ],
      stopDoing: ["Late meetings"],
    });

    const plan = await buildPlan(request);

    expect(plan.goals.map((goal) => goal.title)).toEqual(["Walk"]);
    expect(plan.goals[0].insightIds).toEqual(["I1"]);
    expect(plan.parked.map((goal) => goal.title)).toEqual(["Course"]);
  });

  it("sends only the records behind active insights", async () => {
    gemini.mockResolvedValue({ summary: "", goals: [], stopDoing: [] });
    await buildPlan(request);
    const { prompt } = gemini.mock.calls[0][0];
    expect(prompt).toContain("E1 |");
    expect(prompt).not.toContain("Uncited entry.");
    expect(prompt).not.toContain("Dismissed idea");
  });
});

describe("writeStory", () => {
  it("drops chapters that cite nothing real", async () => {
    const chapter = { heading: "Spring", body: "I walked.", evidenceIds: ["E1", "E99"] };
    gemini.mockResolvedValue({
      title: "My year",
      opening: "",
      chapters: [chapter, { ...chapter, heading: "Summer", evidenceIds: ["E99"] }],
      closing: "",
    });
    const story = await writeStory({ profile, entries, highlights: [], tone: "warm" });
    expect(story.chapters).toEqual([{ ...chapter, evidenceIds: ["E1"] }]);
  });
});
