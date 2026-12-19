"use client";

import type { Analysis, Insight } from "@/lib/types";
import { useAiEntries } from "@/state/use-ai-entries";
import { useRequest } from "@/state/use-request";
import { useYear } from "@/state/year-context";
import { InsightCard } from "./insight-card";
import { Button, ErrorMessage, Notice, Progress, SectionIntro } from "./ui";
import type { StepProps } from "./workspace";

const GROUPS: { kind: Insight["kind"]; title: string }[] = [
  { kind: "turning_point", title: "Turning points" },
  { kind: "pattern", title: "Patterns" },
  { kind: "blind_spot", title: "Blind spots" },
];

export function InsightsStep({ goTo }: StepProps) {
  const { state, dispatch } = useYear();
  const { selected, omitted } = useAiEntries();
  const { send, isPending, error } = useRequest<Analysis>("/api/analyze");
  const { analysis, isAnalysisStale, profile } = state;

  const findInsights = async () => {
    const result = await send({ profile, entries: selected });
    if (result) dispatch({ type: "analyzed", analysis: result });
  };

  return (
    <section>
      <SectionIntro title="What your year shows">
        Gemini reads your entries together and looks for patterns, turning points and blind spots. Open any entry under
        an insight to check it, and push back when it gets you wrong.
      </SectionIntro>

      {isAnalysisStale && (
        <div className="mb-5">
          <Notice>Your entries changed after these insights were written. Find insights again to update them.</Notice>
        </div>
      )}
      <Button onClick={findInsights} isBusy={isPending} variant={analysis && !isAnalysisStale ? "secondary" : "primary"}>
        {analysis ? "Find insights again" : `Find insights in ${selected.length} entries`}
      </Button>
      {omitted > 0 && (
        <p className="mt-2 text-sm text-warn">{omitted} of the smallest expenses won&apos;t be read, to stay within limits.</p>
      )}
      <Progress isActive={isPending}>Reading your year. This can take up to a minute.</Progress>
      <ErrorMessage>{error}</ErrorMessage>

      {analysis && (
        <>
          <p className="my-8 max-w-3xl font-display text-2xl font-semibold text-balance">{analysis.headline}</p>
          {GROUPS.map(({ kind, title }) => {
            const insights = analysis.insights.filter((insight) => insight.kind === kind);
            if (insights.length === 0) return null;
            return (
              <section key={kind} className="mb-8">
                <h3 className="mb-3 text-xl font-bold">{title}</h3>
                <div className="grid gap-4">
                  {insights.map((insight) => (
                    <InsightCard key={insight.id} insight={insight} />
                  ))}
                </div>
              </section>
            );
          })}
          {analysis.gaps.length > 0 && (
            <section className="mb-8">
              <h3 className="mb-3 text-xl font-bold">What your data can&apos;t tell you</h3>
              <ul className="list-disc space-y-1 pl-5">
                {analysis.gaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => goTo("ask")}>Ask about your year</Button>
            <Button variant="secondary" onClick={() => goTo("plan")}>
              Build a plan
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
