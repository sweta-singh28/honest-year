import { z } from "zod";
import { entrySchema, INSIGHT_KINDS, insightSchema, LIMITS, profileSchema, STORY_TONES, STRENGTHS } from "@/lib/types";

const entries = z.array(entrySchema).min(1, "Add some entries first.").max(LIMITS.entries);
/** Excluded entries should never reach the server, so a request containing one is rejected. */
const entriesForAi = entries.refine(
  (list) => list.every((entry) => entry.visibility !== "excluded"),
  "Excluded entries can't be sent to the AI.",
);
const entriesForStory = entries.refine(
  (list) => list.every((entry) => entry.visibility === "shareable"),
  "Only shareable entries can be used in a story.",
);
const insights = z.array(insightSchema).max(30);

/** What the browser may send to each route. */
export const requests = {
  analyze: z.object({ profile: profileSchema, entries: entriesForAi }),
  ask: z.object({
    profile: profileSchema,
    entries: entriesForAi,
    insights,
    question: z.string().trim().min(3, "Type a question first.").max(LIMITS.question),
    history: z.array(z.object({ question: z.string().max(LIMITS.question), answer: z.string().max(3000) })).max(5),
  }),
  challenge: z.object({
    profile: profileSchema,
    entries: entriesForAi,
    insight: insightSchema,
    noteId: z.string().regex(/^N\d{1,5}$/),
  }),
  plan: z.object({
    profile: profileSchema,
    entries: entriesForAi,
    insights: insights.min(1, "Find your insights first, then build a plan."),
    hoursPerWeek: z.number().min(1).max(60),
    focus: z.string().trim().max(LIMITS.question),
  }),
  story: z.object({
    profile: profileSchema,
    entries: entriesForStory,
    highlights: z.array(z.object({ kind: z.enum(INSIGHT_KINDS), evidenceIds: z.array(z.string()).max(60) })).max(30),
    tone: z.enum(STORY_TONES),
  }),
};

const ids = z.array(z.string()).describe("IDs copied exactly from the records, such as E12 or N3");
const confidence = z.enum(STRENGTHS);

/** What Gemini must return for each task. */
export const replies = {
  analysis: z.object({
    headline: z.string().describe("One honest sentence that sums up the year"),
    insights: z.array(
      z.object({
        kind: z.enum(INSIGHT_KINDS),
        title: z.string().describe("The finding itself, under 14 words"),
        explanation: z.string().describe("2 to 4 sentences on what happened and when, naming months or events and never record IDs"),
        evidenceIds: ids,
        confidence,
        wouldChange: z.string().describe("What extra record would overturn this finding"),
      }),
    ),
    gaps: z.array(z.string()).describe("What these records cannot show, including thin months"),
  }),
  answer: z.object({
    answer: z.string().describe("Direct answer in 1 to 3 sentences"),
    points: z.array(z.object({ claim: z.string(), evidenceIds: ids })),
    confidence,
    missing: z.string().describe("What is missing from the records that limits this answer, or an empty string"),
  }),
  challenge: z.object({
    verdict: z.enum(["upheld", "revised", "withdrawn"]),
    reply: z.string().describe("2 to 3 sentences to the user explaining the verdict"),
    title: z.string(),
    explanation: z.string(),
    evidenceIds: ids,
    confidence,
    wouldChange: z.string(),
  }),
  plan: z.object({
    summary: z.string(),
    goals: z.array(
      z.object({
        title: z.string(),
        why: z.string(),
        insightIds: z.array(z.string()),
        firstStep: z.string().describe("Something doable in under 30 minutes this week"),
        weeklyHours: z.number().min(0).max(60),
        quarter: z.enum(["Q1", "Q2", "Q3", "Q4"]),
        measure: z.string(),
        risk: z.string().describe("What in this year's records suggests this could fail"),
      }),
    ),
    stopDoing: z.array(z.string()),
  }),
  story: z.object({
    title: z.string(),
    opening: z.string(),
    chapters: z.array(z.object({ heading: z.string(), body: z.string(), evidenceIds: ids })),
    closing: z.string(),
  }),
};
