import Papa from "papaparse";
import { LIMITS } from "../types";
import { readLeadingDate } from "./dates";
import type { DraftEntry, ParseOutcome } from "./index";

const COLUMN_PATTERNS = {
  date: /\b(date|day|when|start|month|timestamp)\b/i,
  minutes: /\b(minutes|mins?)\b/i,
  hours: /\b(hours|hrs?|duration|time spent)\b/i,
  amount: /\b(amount|cost|price|spend|spent|total|debit|value)\b/i,
} as const;

function findColumn(headers: string[], pattern: RegExp): string | undefined {
  // Underscores count as word characters, so "start_date" needs spacing out first.
  return headers.find((header) => pattern.test(header.replace(/[_-]+/g, " ")));
}

/** Reads the first number in "₹1,250.50", "Rs. 500/-" or "(300)". Signs are ignored. */
export function readNumber(value: string | undefined): number | null {
  const match = /\d[\d,]*(?:\.\d+)?/.exec(value ?? "");
  return match ? Number(match[0].replaceAll(",", "")) : null;
}

/** Reads "1:30" as an hour and a half, and plain numbers in the column's own unit. */
function readHours(value: string | undefined, unitsPerHour: number): number | null {
  const clock = /^\s*(\d+):(\d{2})(?::\d{2})?\s*$/.exec(value ?? "");
  if (clock) return Number(clock[1]) + Number(clock[2]) / 60;
  const amount = readNumber(value);
  return amount === null ? null : amount / unitsPerHour;
}

/** Reads any CSV with a header row. Money columns make it an expense file; otherwise an activity file. */
export function parseCsv(content: string): ParseOutcome {
  const { data, meta } = Papa.parse<Record<string, string>>(content.trim(), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });
  const headers = meta.fields ?? [];
  const dateColumn = findColumn(headers, COLUMN_PATTERNS.date);
  const minutesColumn = findColumn(headers, COLUMN_PATTERNS.minutes);
  const timeColumn = minutesColumn ?? findColumn(headers, COLUMN_PATTERNS.hours);
  // "Total hours" is time, not money, so the time column is ruled out first.
  const amountColumn = findColumn(headers.filter((header) => header !== timeColumn), COLUMN_PATTERNS.amount);
  const kind = amountColumn ? "expense" : "activity";

  const entries: DraftEntry[] = [];
  for (const row of data) {
    const text = headers
      .filter((header) => header !== dateColumn && row[header]?.trim())
      .map((header) => `${header}: ${row[header].trim()}`)
      .join("; ")
      .slice(0, LIMITS.entryText);
    if (!text) continue;

    entries.push({
      date: readLeadingDate(row[dateColumn ?? ""]?.trim() ?? "")?.date ?? null,
      kind,
      text,
      amount: readNumber(row[amountColumn ?? ""]),
      hours: readHours(row[timeColumn ?? ""], minutesColumn ? 60 : 1),
    });
  }

  const warnings = dateColumn ? [] : ["No date column found, so these rows can't be placed in a month."];
  return { entries, warnings };
}
