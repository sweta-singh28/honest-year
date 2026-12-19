const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_NAME =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?";

const WEEKDAY = /^(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\b[.,]?\s+/i;

const ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ]\d{1,2}:\d{2}[\d:.]*(?:Z|[+-]\d{2}:?\d{2})?)?/;
const ISO_MONTH = /^(\d{4})-(\d{2})(?![\d-])/;
const NUMERIC = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/;
const DAY_FIRST = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_NAME},?\\s+(\\d{4})`, "i");
const MONTH_FIRST = new RegExp(`^${MONTH_NAME}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, "i");
const MONTH_ONLY = new RegExp(`^${MONTH_NAME}\\s+(\\d{4})`, "i");

export interface LeadingDate {
  date: string;
  /** Whatever follows the date on the same line. */
  rest: string;
}

function toIsoDate(year: number, month: number, day: number): string | null {
  const candidate = new Date(Date.UTC(year, month - 1, day));
  const isRealDate = candidate.getUTCMonth() === month - 1 && candidate.getUTCDate() === day;
  return isRealDate ? candidate.toISOString().slice(0, 10) : null;
}

function monthNumber(name: string): number {
  return MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
}

function resolve(line: string): { date: string | null; length: number } | null {
  let match = ISO.exec(line);
  if (match) return { date: toIsoDate(+match[1], +match[2], +match[3]), length: match[0].length };

  match = ISO_MONTH.exec(line);
  if (match && +match[2] >= 1 && +match[2] <= 12) return { date: match[0], length: match[0].length };

  match = NUMERIC.exec(line);
  if (match) {
    const [first, second, year] = [+match[1], +match[2], +match[3]];
    // Ambiguous dates are read day-first; 03/25/2026 can only be month-first.
    const date = toIsoDate(year, second, first) ?? toIsoDate(year, first, second);
    return { date, length: match[0].length };
  }

  match = DAY_FIRST.exec(line);
  if (match) return { date: toIsoDate(+match[3], monthNumber(match[2]), +match[1]), length: match[0].length };

  match = MONTH_FIRST.exec(line);
  if (match) return { date: toIsoDate(+match[3], monthNumber(match[1]), +match[2]), length: match[0].length };

  match = MONTH_ONLY.exec(line);
  if (match) {
    const month = String(monthNumber(match[1])).padStart(2, "0");
    return { date: `${match[2]}-${month}`, length: match[0].length };
  }
  return null;
}

/** Reads a date at the start of a line, such as "2026-03-04: ..." or "4 March 2026 - ...". */
export function readLeadingDate(line: string): LeadingDate | null {
  const text = line.replace(WEEKDAY, "");
  const resolved = resolve(text);
  if (!resolved?.date) return null;
  const rest = text.slice(resolved.length).replace(/^[\s:,|\-–—*]+/, "").trim();
  return { date: resolved.date, rest };
}
