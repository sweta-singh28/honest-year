"use client";

import { Check } from "lucide-react";
import { useState, type ComponentType } from "react";
import { useYear } from "@/state/year-context";
import type { YearState } from "@/state/year-state";
import { AskStep } from "./ask-step";
import { EmptyYear } from "./empty-year";
import { EvidenceStep } from "./evidence-step";
import { ImportStep } from "./import-step";
import { InsightsStep } from "./insights-step";
import { PlanStep } from "./plan-step";
import { StoryStep } from "./story-step";

export interface StepProps {
  goTo: (step: StepId) => void;
}

interface Step {
  id: StepId;
  label: string;
  Component: ComponentType<StepProps>;
  isDone: (state: YearState) => boolean;
}

type StepId = "import" | "evidence" | "insights" | "ask" | "plan" | "story";

const STEPS: Step[] = [
  { id: "import", label: "Add your year", Component: ImportStep, isDone: (state) => state.entries.length > 0 },
  { id: "evidence", label: "Evidence", Component: EvidenceStep, isDone: (state) => state.analysis !== null },
  { id: "insights", label: "Insights", Component: InsightsStep, isDone: (state) => state.analysis !== null },
  { id: "ask", label: "Ask", Component: AskStep, isDone: (state) => state.turns.length > 0 },
  { id: "plan", label: "Plan", Component: PlanStep, isDone: (state) => state.plan !== null },
  { id: "story", label: "Story", Component: StoryStep, isDone: (state) => state.story !== null },
];

export function Workspace() {
  const { state, dispatch } = useYear();
  const [current, setCurrent] = useState<StepId>("import");
  const hasEntries = state.entries.length > 0;
  const { Component, label } = STEPS.find((step) => step.id === current) ?? STEPS[0];

  const goTo = (step: StepId) => {
    setCurrent(step);
    // Move focus with the view, so keyboard and screen-reader users land on the new step.
    requestAnimationFrame(() => document.getElementById("step-title")?.focus());
  };

  const clearEverything = () => {
    if (!window.confirm("Remove all entries, insights, answers, your plan and your story?")) return;
    dispatch({ type: "cleared" });
    goTo("import");
  };

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:bg-surface focus:p-3">
        Skip to content
      </a>
      <header className="bg-hero text-on-hero">
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-3 px-4 pt-8">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight">Honest Year</h1>
            <p className="mt-1 text-lg text-hero-muted">Your year in review, with the evidence attached.</p>
          </div>
          {hasEntries && (
            <button type="button" onClick={clearEverything} className="min-h-11 text-sm underline underline-offset-4 hover:no-underline">
              Clear everything
            </button>
          )}
        </div>
        <nav aria-label="Steps" className="mx-auto mt-6 max-w-5xl overflow-x-auto px-4 pb-4">
          <ol className="flex gap-1">
            {STEPS.map((step, index) => (
              <li key={step.id}>
                <button
                  type="button"
                  aria-current={step.id === current ? "step" : undefined}
                  onClick={() => goTo(step.id)}
                  className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full py-1.5 pl-2 pr-4 font-semibold text-hero-muted hover:bg-white/10 hover:text-on-hero aria-[current=step]:bg-on-hero aria-[current=step]:text-hero"
                >
                  <span aria-hidden className="grid size-7 place-items-center rounded-full border border-current text-sm tabular-nums">
                    {step.isDone(state) ? <Check className="size-4" /> : index + 1}
                  </span>
                  {step.label}
                  {step.isDone(state) && <span className="sr-only"> (done)</span>}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-8">
        {hasEntries || current === "import" ? (
          <Component goTo={goTo} />
        ) : (
          <EmptyYear goTo={goTo} stepLabel={label} />
        )}
      </main>
    </>
  );
}
