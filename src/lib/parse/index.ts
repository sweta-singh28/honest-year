import type { Entry, EntryKind } from "../types";
import { parseCsv } from "./csv";
import { parseIcs } from "./ics";
import { parseText } from "./text";

/** An entry before it has an ID, a source or a privacy setting. */
export type DraftEntry = Pick<Entry, "date" | "kind" | "text" | "amount" | "hours">;

export interface ParseOutcome {
  entries: DraftEntry[];
  warnings: string[];
}

export const SUPPORTED_EXTENSIONS = [".md", ".txt", ".csv", ".ics"] as const;
const PROJECT_FILE = /project|log|retro|sprint|standup/i;

function guessTextKind(fileName: string): EntryKind {
  return PROJECT_FILE.test(fileName) ? "project" : "journal";
}

/** Turns one file into dated entries. Runs in the browser, so raw files are never uploaded. */
export function parseFile(fileName: string, content: string): ParseOutcome {
  const extension = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  switch (extension) {
    case ".csv":
      return parseCsv(content);
    case ".ics":
      return parseIcs(content);
    case ".md":
    case ".txt":
      return { entries: parseText(content, guessTextKind(fileName)), warnings: [] };
    default:
      return { entries: [], warnings: [`${fileName} isn't supported. Use ${SUPPORTED_EXTENSIONS.join(", ")}.`] };
  }
}

/** Gives drafts stable IDs that continue from the entries already loaded. */
export function assignIds(drafts: DraftEntry[], source: string, existing: Entry[]): Entry[] {
  const highest = existing.reduce((max, entry) => Math.max(max, Number(entry.id.slice(1))), 0);
  return drafts.map((draft, index) => ({
    ...draft,
    id: `E${highest + index + 1}`,
    source: source.slice(0, 120),
    visibility: "shareable",
  }));
}
