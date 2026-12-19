"use client";

import { useMemo } from "react";
import { selectForModel, type Selection } from "@/lib/evidence";
import { entriesForAi } from "@/lib/privacy";
import { useYear } from "./year-context";

/** The entries the AI is allowed to read for the user's own insights, trimmed to the request limit. */
export function useAiEntries(): Selection {
  const { entries, profile } = useYear().state;
  return useMemo(() => selectForModel(entriesForAi(entries), profile.year), [entries, profile.year]);
}
