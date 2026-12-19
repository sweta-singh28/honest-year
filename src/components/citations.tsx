"use client";

import { Lock } from "lucide-react";
import { useId, useState } from "react";
import { formatDate } from "@/lib/format";
import type { Entry } from "@/lib/types";
import { useYear } from "@/state/year-context";

/** The evidence behind a claim. Each button opens the exact entry it refers to. */
export function Citations({ ids }: { ids: string[] }) {
  const { state } = useYear();
  const [openId, setOpenId] = useState<string | null>(null);
  const panelId = useId();
  const wanted = new Set(ids);
  const entries = state.entries.filter((entry) => wanted.has(entry.id));
  const openEntry = entries.find((entry) => entry.id === openId);

  if (entries.length === 0) return null;
  return (
    <div className="mt-3">
      <ul aria-label="Evidence" className="flex flex-wrap gap-2">
        {entries.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              aria-expanded={entry.id === openId}
              aria-controls={panelId}
              onClick={() => setOpenId(entry.id === openId ? null : entry.id)}
              className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line bg-ground px-3 text-sm tabular-nums hover:border-accent aria-expanded:border-accent aria-expanded:bg-accent aria-expanded:text-on-accent"
            >
              {entry.visibility === "private" && <Lock aria-label="Private" className="size-3" />}
              {entry.id} · {formatDate(entry.date)}
            </button>
          </li>
        ))}
      </ul>
      <div id={panelId} aria-live="polite">
        {openEntry && <EntryQuote entry={openEntry} />}
      </div>
    </div>
  );
}

function EntryQuote({ entry }: { entry: Entry }) {
  return (
    <figure className="mt-3 rounded-md bg-sunken p-4">
      <blockquote>{entry.text}</blockquote>
      <figcaption className="mt-2 text-sm text-muted">
        {formatDate(entry.date)}, {entry.kind}, from {entry.source}
      </figcaption>
    </figure>
  );
}
