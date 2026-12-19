import { gradeEvidence, weakerOf } from "./evidence";
import type { Entry, Strength } from "./types";

export type EntryIndex = ReadonlyMap<string, Entry>;

export function indexEntries(entries: Entry[]): EntryIndex {
  return new Map(entries.map((entry) => [entry.id, entry]));
}

/** Drops duplicate and invented IDs, so the model can only cite entries that exist. */
export function validIds(ids: string[], index: EntryIndex): string[] {
  return [...new Set(ids)].filter((id) => index.has(id));
}

/** Combines the model's own confidence with the evidence count; the weaker one wins. */
export function assess(
  ids: string[],
  claimed: Strength,
  index: EntryIndex,
): { strength: Strength; strengthReason: string } {
  const cited = ids.flatMap((id) => index.get(id) ?? []);
  const { strength, reason } = gradeEvidence(cited);
  return { strength: weakerOf(strength, claimed), strengthReason: reason };
}
