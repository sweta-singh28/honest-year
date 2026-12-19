import type { z } from "zod";
import { assess, indexEntries, validIds } from "@/lib/citations";
import { fitToBudget } from "@/lib/plan";
import type { Analysis, Answer, ChallengeResult, Plan, Story } from "@/lib/types";
import { generateStructured } from "./gemini";
import { analysisPrompt, askPrompt, challengePrompt, planPrompt, storyPrompt } from "./prompts";
import { replies, type requests } from "./schemas";

type RequestFor<K extends keyof typeof requests> = z.infer<(typeof requests)[K]>;

export async function analyze({ profile, entries }: RequestFor<"analyze">): Promise<Analysis> {
  const reply = await generateStructured(analysisPrompt(profile, entries), replies.analysis);
  const index = indexEntries(entries);

  const insights = reply.insights
    .map(({ confidence, ...insight }) => {
      const evidenceIds = validIds(insight.evidenceIds, index);
      return { ...insight, evidenceIds, ...assess(evidenceIds, confidence, index) };
    })
    .filter((insight) => insight.evidenceIds.length > 0)
    .map((insight, position) => ({ ...insight, id: `I${position + 1}`, status: "active" as const }));

  return { headline: reply.headline, insights, gaps: reply.gaps };
}

export async function ask(request: RequestFor<"ask">): Promise<Answer> {
  const { profile, entries, insights, question, history } = request;
  const reply = await generateStructured(askPrompt(profile, entries, insights, question, history), replies.answer);
  const index = indexEntries(entries);

  const checked = reply.points.map((point) => ({ ...point, evidenceIds: validIds(point.evidenceIds, index) }));
  const points = checked.filter((point) => point.evidenceIds.length > 0);
  const unsupported = checked.filter((point) => point.evidenceIds.length === 0).map((point) => point.claim);
  const citedIds = [...new Set(points.flatMap((point) => point.evidenceIds))];

  return {
    answer: reply.answer,
    points,
    unsupported,
    missing: reply.missing,
    ...assess(citedIds, reply.confidence, index),
  };
}

export async function challenge(request: RequestFor<"challenge">): Promise<ChallengeResult> {
  const { profile, entries, insight, noteId } = request;
  const result = await generateStructured(challengePrompt(profile, entries, insight, noteId), replies.challenge);
  const { verdict, reply } = result;

  if (verdict === "upheld") return { verdict, reply, insight };
  if (verdict === "withdrawn") return { verdict, reply, insight: { ...insight, status: "dismissed" } };

  const index = indexEntries(entries);
  const cited = validIds(result.evidenceIds, index);
  // A revision that cites nothing real keeps the evidence it started with.
  const evidenceIds = cited.length > 0 ? cited : insight.evidenceIds;
  return {
    verdict,
    reply,
    insight: {
      ...insight,
      title: result.title,
      explanation: result.explanation,
      wouldChange: result.wouldChange,
      evidenceIds,
      status: "revised",
      ...assess(evidenceIds, result.confidence, index),
    },
  };
}

export async function buildPlan(request: RequestFor<"plan">): Promise<Plan> {
  const { profile, entries, insights, hoursPerWeek, focus } = request;
  // The plan builds on conclusions, so it only needs the records behind them.
  const active = insights.filter((insight) => insight.status !== "dismissed");
  const citedIds = new Set(active.flatMap((insight) => insight.evidenceIds));
  const cited = entries.filter((entry) => citedIds.has(entry.id));

  const reply = await generateStructured(planPrompt(profile, cited, active, hoursPerWeek, focus), replies.plan);
  const knownInsights = new Set(active.map((insight) => insight.id));
  const goals = reply.goals.map((goal) => ({
    ...goal,
    insightIds: [...new Set(goal.insightIds)].filter((id) => knownInsights.has(id)),
  }));

  return { summary: reply.summary, stopDoing: reply.stopDoing, ...fitToBudget(goals, hoursPerWeek) };
}

export async function writeStory({ profile, entries, highlights, tone }: RequestFor<"story">): Promise<Story> {
  const reply = await generateStructured(storyPrompt(profile, entries, highlights, tone), replies.story);
  const index = indexEntries(entries);
  const chapters = reply.chapters
    .map((chapter) => ({ ...chapter, evidenceIds: validIds(chapter.evidenceIds, index) }))
    .filter((chapter) => chapter.evidenceIds.length > 0);
  return { ...reply, chapters };
}
