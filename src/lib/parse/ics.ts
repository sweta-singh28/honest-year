import { LIMITS } from "../types";
import type { DraftEntry, ParseOutcome } from "./index";

const MS_PER_HOUR = 3_600_000;

interface IcsTime {
  iso: string;
  millis: number;
  /** "19:00", with "UTC" when the export gives no local time. Null for all-day events. */
  clock: string | null;
}

function readTime(value: string | undefined): IcsTime | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z)?)?/.exec(value ?? "");
  if (!match) return null;
  const [, year, month, day, hour, minute, utc] = match;
  return {
    iso: `${year}-${month}-${day}`,
    millis: Date.UTC(+year, +month - 1, +day, +(hour ?? 0), +(minute ?? 0)),
    clock: hour ? `${hour}:${minute}${utc ? " UTC" : ""}` : null,
  };
}

function unescapeText(value: string): string {
  return value.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}

function readFields(block: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const line of block.split(/\r?\n/)) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    // "DTSTART;TZID=Asia/Kolkata:2026..." - keep the name, drop the parameters.
    const name = line.slice(0, colon).split(";")[0].toUpperCase();
    if (!fields.has(name)) fields.set(name, line.slice(colon + 1));
  }
  return fields;
}

/** Reads events from a calendar export (.ics). */
export function parseIcs(content: string): ParseOutcome {
  const unfolded = content.replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1);
  const entries: DraftEntry[] = [];
  let recurring = 0;

  for (const block of blocks) {
    const fields = readFields(block.split("END:VEVENT")[0]);
    const start = readTime(fields.get("DTSTART"));
    const end = readTime(fields.get("DTEND"));
    const isRecurring = fields.has("RRULE");
    if (isRecurring) recurring += 1;

    const title = unescapeText(fields.get("SUMMARY") ?? "") || "Untitled event";
    const isTimed = start?.clock && end?.clock;
    const time = isTimed ? `, ${start.clock} to ${end.clock}` : "";
    entries.push({
      date: start?.iso ?? null,
      kind: "calendar",
      text: `${title}${isRecurring ? " (repeating)" : ""}${time}`.slice(0, LIMITS.entryText),
      amount: null,
      hours: isTimed ? Math.max(0, (end.millis - start.millis) / MS_PER_HOUR) : null,
    });
  }

  const warnings = recurring ? [`${recurring} repeating event(s) are counted once, on their first date.`] : [];
  return { entries, warnings };
}
