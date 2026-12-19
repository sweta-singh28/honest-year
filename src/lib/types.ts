import { z } from "zod";

/** Limits shared by the browser (to trim before sending) and the server (to reject). */
export const LIMITS = {
  entryText: 600,
  entries: 1200,
  question: 500,
  privateTerms: 30,
} as const;

export const ENTRY_KINDS = ["journal", "calendar", "expense", "activity", "project", "note"] as const;
export const VISIBILITIES = ["shareable", "private", "excluded"] as const;
export const STRENGTHS = ["thin", "moderate", "strong"] as const;
export const INSIGHT_KINDS = ["pattern", "turning_point", "blind_spot"] as const;
export const STORY_TONES = ["warm", "plain", "playful"] as const;

/** One dated fact from the user's year. Every insight must point back to these. */
export const entrySchema = z.object({
  id: z.string().regex(/^[EN]\d{1,5}$/),
  /** YYYY-MM-DD, YYYY-MM when only the month is known, or null when undated. */
  date: z
    .string()
    .regex(/^\d{4}-\d{2}(-\d{2})?$/)
    .nullable(),
  kind: z.enum(ENTRY_KINDS),
  source: z.string().max(120),
  text: z.string().min(1).max(LIMITS.entryText),
  amount: z.number().finite().nullable(),
  hours: z.number().finite().nullable(),
  visibility: z.enum(VISIBILITIES),
});

export const profileSchema = z.object({
  subject: z.enum(["person", "team"]),
  name: z.string().max(60),
  year: z.number().int().min(1970).max(2100),
});

export const insightSchema = z.object({
  id: z.string().max(10),
  kind: z.enum(INSIGHT_KINDS),
  title: z.string().min(1).max(300),
  explanation: z.string().max(3000),
  evidenceIds: z.array(z.string()).max(60),
  strength: z.enum(STRENGTHS),
  strengthReason: z.string().max(300),
  /** What extra evidence would overturn this insight. */
  wouldChange: z.string().max(1000),
  status: z.enum(["active", "revised", "dismissed"]),
});

export type Entry = z.infer<typeof entrySchema>;
export type EntryKind = Entry["kind"];
export type Visibility = Entry["visibility"];
export type Strength = (typeof STRENGTHS)[number];
export type Profile = z.infer<typeof profileSchema>;
export type Insight = z.infer<typeof insightSchema>;
export type StoryTone = (typeof STORY_TONES)[number];

export interface Analysis {
  headline: string;
  insights: Insight[];
  /** Plain admissions about what the data cannot show. */
  gaps: string[];
}

export interface AnswerPoint {
  claim: string;
  evidenceIds: string[];
}

export interface Answer {
  answer: string;
  points: AnswerPoint[];
  /** Claims the model made without any valid citation, shown separately as guesses. */
  unsupported: string[];
  strength: Strength;
  strengthReason: string;
  missing: string;
}

export interface ChallengeResult {
  verdict: "upheld" | "revised" | "withdrawn";
  reply: string;
  insight: Insight;
}

export interface Goal {
  title: string;
  why: string;
  insightIds: string[];
  firstStep: string;
  weeklyHours: number;
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  measure: string;
  risk: string;
}

export interface Plan {
  summary: string;
  goals: Goal[];
  /** Good ideas that did not fit the user's weekly hours. */
  parked: Goal[];
  stopDoing: string[];
}

export interface StoryChapter {
  heading: string;
  body: string;
  evidenceIds: string[];
}

export interface Story {
  title: string;
  opening: string;
  chapters: StoryChapter[];
  closing: string;
}
