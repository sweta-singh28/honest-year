"use client";

import { useState, type ComponentType } from "react";
import { useYear } from "@/state/year-context";
import { AskStep } from "./ask-step";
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
}

type StepId = "import" | "evidence" | "insights" | "ask" | "plan" | "story";

const STEPS: Step[] = [
  { id: "import", label: "Add your year", Component: ImportStep },
  { id: "evidence", label: "Evidence", Component: EvidenceStep },
  { id: "insights", label: "Insights", Component: InsightsStep },
  { id: "ask", label: "Ask", Component: AskStep },
  { id: "plan", label: "Plan", Component: PlanStep },
  { id: "story", label: "Story", Component: StoryStep },
];

export function Workspace() {
  const { state, dispatch } = useYear();
  const [current, setCurrent] = useState<StepId>("import");
  const hasEntries = state.entries.length > 0;
  const { Component } = STEPS.find((step) => step.id === current) ?? STEPS[0];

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
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-3 px-4 pt-6">
          <div>
            <h1 className="text-2xl font-extrabold">Honest Year</h1>
            <p className="text-muted">Your year in review, with the evidence attached.</p>
          </div>
          {hasEntries && (
            <button type="button" onClick={clearEverything} className="min-h-11 text-sm text-danger underline">
              Clear everything
            </button>
          )}
        </div>
        <nav aria-label="Steps" className="mx-auto mt-4 max-w-5xl overflow-x-auto px-4">
          <ol className="flex gap-1">
            {STEPS.map((step, index) => (
              <li key={step.id}>
                <button
                  type="button"
                  aria-current={step.id === current ? "step" : undefined}
                  disabled={!hasEntries && step.id !== "import"}
                  onClick={() => goTo(step.id)}
                  className="min-h-11 whitespace-nowrap border-b-4 border-transparent px-3 py-2 font-semibold text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 aria-[current=step]:border-accent aria-[current=step]:text-ink"
                >
                  {index + 1}. {step.label}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-8">
        <Component goTo={goTo} />
      </main>
    </>
  );
}
