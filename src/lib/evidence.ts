import { LIMITS, STRENGTHS, type Entry, type EntryKind, type Strength } from "./types";

export interface MonthStats {
  /** YYYY-MM */
  month: string;
  counts: Partial<Record<EntryKind, number>>;
  total: number;
  spend: number;
  hours: number;
}

export interface Grade {
  strength: Strength;
  reason: string;
}

const STRONG_ENTRIES = 5;
const STRONG_KINDS = 2;
const MODERATE_ENTRIES = 3;

export function monthOf(entry: Entry): string | null {
  return entry.date?.slice(0, 7) ?? null;
}

/** Totals are calculated here, never by the model, so the numbers it explains are right. */
export function monthlyStats(entries: Entry[], year: number): MonthStats[] {
  const months = Array.from({ length: 12 }, (_, index): MonthStats => ({
    month: `${year}-${String(index + 1).padStart(2, "0")}`,
    counts: {},
    total: 0,
    spend: 0,
    hours: 0,
  }));
  const byMonth = new Map(months.map((stats) => [stats.month, stats]));

  for (const entry of entries) {
    const stats = byMonth.get(monthOf(entry) ?? "");
    if (!stats) continue;
    stats.counts[entry.kind] = (stats.counts[entry.kind] ?? 0) + 1;
    stats.total += 1;
    stats.spend += entry.amount ?? 0;
    stats.hours += entry.hours ?? 0;
  }
  return months;
}

/** The year most entries fall in, or null when nothing is dated. */
export function dominantYear(entries: Entry[]): number | null {
  const counts = new Map<number, number>();
  for (const entry of entries) {
    if (!entry.date) continue;
    const year = Number(entry.date.slice(0, 4));
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  return ranked[0]?.[0] ?? null;
}

/** Rates evidence by how much there is and how varied it is, not by how sure the model sounds. */
export function gradeEvidence(entries: Entry[]): Grade {
  const count = entries.length;
  const kinds = new Set(entries.map((entry) => entry.kind)).size;
  const reason = `${count} ${count === 1 ? "entry" : "entries"} from ${kinds} ${kinds === 1 ? "type" : "types"} of record`;

  if (count >= STRONG_ENTRIES && kinds >= STRONG_KINDS) return { strength: "strong", reason };
  if (count >= MODERATE_ENTRIES) return { strength: "moderate", reason };
  return { strength: "thin", reason };
}

export function weakerOf(a: Strength, b: Strength): Strength {
  return STRENGTHS.indexOf(a) <= STRENGTHS.indexOf(b) ? a : b;
}

export interface Selection {
  selected: Entry[];
  /** How many entries did not fit and were left out of the AI's reading. */
  omitted: number;
}

/** Keeps requests within limits. Small expenses go first because they say the least individually. */
export function selectForModel(entries: Entry[], year: number, max: number = LIMITS.entries): Selection {
  const inYear = entries.filter((entry) => !entry.date || entry.date.startsWith(String(year)));
  if (inYear.length <= max) return { selected: inYear, omitted: 0 };

  const weight = (entry: Entry) => (entry.kind === "expense" ? (entry.amount ?? 0) : Number.MAX_SAFE_INTEGER);
  const kept = new Set([...inYear].sort((a, b) => weight(b) - weight(a)).slice(0, max));
  return { selected: inYear.filter((entry) => kept.has(entry)), omitted: inYear.length - max };
}
