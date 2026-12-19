"use client";

import { useState, type FormEvent } from "react";
import { LIMITS, type Answer } from "@/lib/types";
import { useAiEntries } from "@/state/use-ai-entries";
import { useRequest } from "@/state/use-request";
import { useYear } from "@/state/year-context";
import type { Turn } from "@/state/year-state";
import { Citations } from "./citations";
import { Button, ErrorMessage, Progress, SectionIntro, StrengthBadge } from "./ui";
import type { StepProps } from "./workspace";

const REMEMBERED_TURNS = 5;
const SUGGESTIONS = [
  "Which months drained me most, and why?",
  "What did I say mattered but rarely make time for?",
  "When was I at my best, and what was different?",
  "What did I quietly stop doing?",
];

export function AskStep({ goTo }: StepProps) {
  const { state, dispatch } = useYear();
  const { selected } = useAiEntries();
  const { send, isPending, error } = useRequest<Answer>("/api/ask");
  const [question, setQuestion] = useState("");

  const ask = async (text: string) => {
    const answer = await send({
      profile: state.profile,
      entries: selected,
      insights: state.analysis?.insights ?? [],
      question: text,
      history: state.turns
        .slice(-REMEMBERED_TURNS)
        .map((turn) => ({ question: turn.question, answer: turn.answer.answer })),
    });
    if (!answer) return;
    dispatch({ type: "answered", turn: { question: text, answer } });
    setQuestion("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(question.trim());
  };

  return (
    <section>
      <SectionIntro title="Ask about your year">
        Answers come only from your entries. If they can&apos;t settle the question, you&apos;ll be told so.
      </SectionIntro>

      <div className="mb-8 grid gap-5" aria-live="polite">
        {state.turns.map((turn, index) => (
          <AnswerCard key={`${index}-${turn.question}`} turn={turn} />
        ))}
      </div>

      <form onSubmit={submit} className="card">
        <label className="label" htmlFor="question">
          {state.turns.length > 0 ? "Ask a follow-up" : "Your question"}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="question"
            className="field"
            required
            minLength={3}
            maxLength={LIMITS.question}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <Button type="submit" isBusy={isPending}>
            Ask
          </Button>
        </div>
        <Progress isActive={isPending}>Looking through your entries.</Progress>
        <ErrorMessage>{error}</ErrorMessage>
        <p className="mb-2 mt-4 text-sm font-semibold">Or try one of these</p>
        <ul className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                disabled={isPending}
                onClick={() => void ask(suggestion)}
                className="min-h-10 rounded-full border border-line bg-ground px-4 text-left hover:border-accent disabled:opacity-60"
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      </form>

      <div className="mt-6">
        <Button variant="secondary" onClick={() => goTo("plan")}>
          Build a plan
        </Button>
      </div>
    </section>
  );
}

function AnswerCard({ turn: { question, answer } }: { turn: Turn }) {
  return (
    <article className="card">
      <h3 className="text-lg font-bold">{question}</h3>
      <p className="my-2 max-w-3xl text-lg">{answer.answer}</p>
      <StrengthBadge strength={answer.strength} reason={answer.strengthReason} />
      <ul className="mt-4 grid gap-4">
        {answer.points.map((point) => (
          <li key={point.claim} className="border-t border-line pt-4">
            <p>{point.claim}</p>
            <Citations ids={point.evidenceIds} />
          </li>
        ))}
      </ul>
      {answer.unsupported.length > 0 && (
        <div className="mt-4 text-warn">
          <p className="font-semibold">Guesses with no entry behind them</p>
          <ul className="list-disc pl-5">
            {answer.unsupported.map((claim) => (
              <li key={claim}>{claim}</li>
            ))}
          </ul>
        </div>
      )}
      {answer.missing && (
        <p className="mt-4 text-sm text-muted">
          <span className="font-semibold">What&apos;s missing:</span> {answer.missing}
        </p>
      )}
    </article>
  );
}
