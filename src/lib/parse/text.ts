import { LIMITS, type EntryKind } from "../types";
import { readLeadingDate } from "./dates";
import type { DraftEntry } from "./index";

const HEADING = /^(#{1,6})\s+/;
/** Deeper than any heading, so a date on an ordinary line ends at the next heading. */
const BODY_LEVEL = 7;
const BULLET = /^[-*•]\s+/;
/** A Markdown rule such as "---" or "* * *". */
const DIVIDER = /^(?:[-*_]\s*){3,}$/;

/** Splits long text at sentence ends so nothing is cut off silently. */
export function splitLongText(text: string, max: number = LIMITS.entryText): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const window = rest.slice(0, max);
    const sentenceEnd = Math.max(window.lastIndexOf(". "), window.lastIndexOf("! "), window.lastIndexOf("? "));
    const wordEnd = window.lastIndexOf(" ");
    const cut = sentenceEnd > max / 2 ? sentenceEnd + 1 : wordEnd > 0 ? wordEnd : max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/**
 * Reads journals, project logs and retrospectives. A date applies to everything
 * below it until the next date or the next undated heading of the same level or
 * higher. Blank lines and bullets start a new entry.
 */
export function parseText(content: string, kind: EntryKind): DraftEntry[] {
  const entries: DraftEntry[] = [];
  let date: string | null = null;
  let dateLevel = BODY_LEVEL;
  let section = "";
  let buffer: string[] = [];

  const flush = () => {
    const text = buffer.join(" ").replace(/\s+/g, " ").trim();
    buffer = [];
    if (!text) return;
    const labelled = section ? `${section}: ${text}` : text;
    for (const part of splitLongText(labelled)) {
      entries.push({ date, kind, text: part, amount: null, hours: null });
    }
  };

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    const bare = line.replace(HEADING, "").replace(BULLET, "").replace(/^\*\*/, "");
    const leading = readLeadingDate(bare);
    const headingLevel = HEADING.exec(line)?.[1].length;

    if (leading) {
      flush();
      date = leading.date;
      dateLevel = headingLevel ?? BODY_LEVEL;
      section = "";
      if (leading.rest) buffer.push(leading.rest);
    } else if (!line || DIVIDER.test(line)) {
      flush();
    } else if (headingLevel) {
      flush();
      section = headingLevel > 1 ? bare : "";
      if (headingLevel <= dateLevel) date = null;
    } else {
      if (BULLET.test(line)) flush();
      buffer.push(bare);
    }
  }
  flush();
  return entries;
}
