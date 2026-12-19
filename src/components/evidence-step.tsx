"use client";

import { useMemo, useState } from "react";
import { formatDate } from "@/lib/format";
import { mentionsPrivateTerm, parsePrivateTerms } from "@/lib/privacy";
import { ENTRY_KINDS, type Entry, type Visibility } from "@/lib/types";
import { useYear } from "@/state/year-context";
import { Button, SectionIntro } from "./ui";
import type { StepProps } from "./workspace";
import { YearGrid } from "./year-grid";

const VISIBILITY_LABELS: Record<Visibility, string> = {
  shareable: "Shareable",
  private: "Private",
  excluded: "Hidden from AI",
};
const PAGE_SIZE = 60;

export function EvidenceStep({ goTo }: StepProps) {
  const { state, dispatch } = useYear();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const terms = useMemo(() => parsePrivateTerms(state.privateTerms), [state.privateTerms]);

  const matches = useMemo(() => {
    const query = search.trim().toLowerCase();
    return state.entries
      .filter((entry) => kind === "all" || entry.kind === kind)
      .filter((entry) => !query || entry.text.toLowerCase().includes(query))
      .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  }, [state.entries, search, kind]);

  const setVisibility = (entries: Entry[], visibility: Visibility) =>
    dispatch({ type: "visibilityChanged", ids: entries.map((entry) => entry.id), visibility });

  return (
    <section>
      <SectionIntro title="Check the evidence">
        Every insight will point back to one of these entries. Decide what stays private before the AI reads anything.
      </SectionIntro>

      <YearGrid entries={state.entries} year={state.profile.year} />

      <div className="card my-5">
        <h3 className="text-xl font-bold">Keep it private</h3>
        <dl className="my-3 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
          <dt className="font-semibold">Private</dt>
          <dd className="text-muted">Used for your own insights, never sent to the story writer.</dd>
          <dt className="font-semibold">Hidden from AI</dt>
          <dd className="text-muted">Never leaves this browser.</dd>
        </dl>
        <label className="label" htmlFor="private-terms">
          Names or words to keep out of your story
        </label>
        <input
          id="private-terms"
          className="field"
          value={state.privateTerms}
          aria-describedby="private-terms-help"
          onChange={(event) => dispatch({ type: "privateTermsChanged", privateTerms: event.target.value })}
        />
        <p id="private-terms-help" className="mt-1 text-sm text-muted">
          Separate with commas, for example: Rohan, therapy, salary. Entries that mention them are left out.
        </p>
      </div>

      <div className="mb-4 grid gap-4 sm:grid-cols-[1fr_12rem]">
        <div>
          <label className="label" htmlFor="search">
            Search entries
          </label>
          <input
            id="search"
            type="search"
            className="field"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="kind">
            Type
          </label>
          <select id="kind" className="field" value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="all">All types</option>
            {ENTRY_KINDS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-muted">
          {matches.length} of {state.entries.length} entries
        </p>
        <Button variant="secondary" disabled={matches.length === 0} onClick={() => setVisibility(matches, "private")}>
          Mark these {matches.length} private
        </Button>
      </div>

      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {matches.slice(0, limit).map((entry) => (
          <li key={entry.id} className="grid gap-2 p-4 sm:grid-cols-[6rem_1fr_11rem] sm:gap-4">
            <p className="text-sm text-muted tabular-nums">
              {entry.id}
              <br />
              {formatDate(entry.date)}
            </p>
            <div>
              <p>{entry.text}</p>
              <p className="mt-1 text-sm text-muted">
                {entry.kind}, {entry.source}
              </p>
              {mentionsPrivateTerm(entry.text, terms) && (
                <p className="mt-1 text-sm font-semibold text-private">Left out of your story: private word</p>
              )}
            </div>
            <select
              aria-label={`Privacy for entry ${entry.id}`}
              className={`field self-start ${entry.visibility === "shareable" ? "" : "bg-private-soft text-private"}`}
              value={entry.visibility}
              onChange={(event) => setVisibility([entry], event.target.value as Visibility)}
            >
              {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={() => goTo("insights")}>Continue to insights</Button>
        {matches.length > limit && (
          <Button variant="secondary" onClick={() => setLimit(limit + PAGE_SIZE)}>
            Show more entries
          </Button>
        )}
      </div>
    </section>
  );
}
