"use client";

import { useState, type FormEvent } from "react";
import { LIMITS, type Goal, type Plan } from "@/lib/types";
import { useAiEntries } from "@/state/use-ai-entries";
import { useRequest } from "@/state/use-request";
import { useYear } from "@/state/year-context";
import { Button, ErrorMessage, Notice, Progress, SectionIntro } from "./ui";
import type { StepProps } from "./workspace";

const DEFAULT_HOURS = 4;

export function PlanStep({ goTo }: StepProps) {
  const { state, dispatch } = useYear();
  const { selected } = useAiEntries();
  const { send, isPending, error } = useRequest<Plan>("/api/plan");
  const [hoursPerWeek, setHoursPerWeek] = useState(DEFAULT_HOURS);
  const [focus, setFocus] = useState("");
  const { analysis, plan, profile } = state;

  if (!analysis) {
    return (
      <section>
        <SectionIntro title={`Plan ${profile.year + 1}`}>
          Your plan is built from your insights, so you need those first.
        </SectionIntro>
        <Button onClick={() => goTo("insights")}>Find insights</Button>
      </section>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = await send({ profile, entries: selected, insights: analysis.insights, hoursPerWeek, focus });
    if (result) dispatch({ type: "planned", plan: result });
  };

  return (
    <section>
      <SectionIntro title={`Plan ${profile.year + 1}`}>
        A few goals that come from this year&apos;s insights and fit the time you really have. Insights you dismissed
        are left out.
      </SectionIntro>

      <form onSubmit={submit} className="card mb-6 grid gap-4 sm:grid-cols-[12rem_1fr]">
        <div>
          <label className="label" htmlFor="hours">
            Spare hours a week
          </label>
          <input
            id="hours"
            type="number"
            min={1}
            max={60}
            required
            className="field"
            value={Number.isNaN(hoursPerWeek) ? "" : hoursPerWeek}
            onChange={(event) => setHoursPerWeek(event.target.valueAsNumber)}
          />
        </div>
        <div>
          <label className="label" htmlFor="focus">
            Anything you want it to focus on? (optional)
          </label>
          <input
            id="focus"
            className="field"
            maxLength={LIMITS.question}
            value={focus}
            onChange={(event) => setFocus(event.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" isBusy={isPending}>
            {plan ? "Build it again" : "Build my plan"}
          </Button>
          <Progress isActive={isPending}>Building a plan from your insights.</Progress>
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      </form>

      {plan && (
        <>
          {state.isPlanStale && <Notice>Your insights changed after this plan was written. Build it again to update it.</Notice>}
          <p className="my-5 max-w-3xl text-lg">{plan.summary}</p>
          <ol className="grid gap-4">
            {plan.goals.map((goal) => (
              <GoalCard key={goal.title} goal={goal} />
            ))}
          </ol>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {plan.stopDoing.length > 0 && (
              <div className="card">
                <h3 className="mb-2 text-xl font-bold">Stop doing</h3>
                <ul className="list-disc space-y-1 pl-5">
                  {plan.stopDoing.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {plan.parked.length > 0 && (
              <div className="card">
                <h3 className="text-xl font-bold">Parked for now</h3>
                <p className="mb-2 text-muted">Good ideas that don&apos;t fit your weekly hours.</p>
                <ul className="list-disc space-y-1 pl-5">
                  {plan.parked.map((goal) => (
                    <li key={goal.title}>
                      {goal.title} ({goal.weeklyHours}h a week, {goal.quarter})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="mt-6">
            <Button onClick={() => goTo("story")}>Write your story</Button>
          </div>
        </>
      )}
    </section>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  const { analysis } = useYear().state;
  const sources = analysis?.insights.filter((insight) => goal.insightIds.includes(insight.id)) ?? [];
  const details = [
    { term: "First step", detail: goal.firstStep },
    { term: "You'll know it's working when", detail: goal.measure },
    { term: "What could get in the way", detail: goal.risk },
    { term: "Comes from", detail: sources.map((insight) => insight.title.replace(/\.$/, "")).join("; ") || "No single insight" },
  ];

  return (
    <li className="card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-bold">{goal.title}</h3>
        <p className="font-semibold tabular-nums">
          {goal.quarter}, {goal.weeklyHours}h a week
        </p>
      </div>
      <p className="my-2 max-w-3xl">{goal.why}</p>
      <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {details.map(({ term, detail }) => (
          <div key={term}>
            <dt className="text-sm font-semibold text-muted">{term}</dt>
            <dd>{detail}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
