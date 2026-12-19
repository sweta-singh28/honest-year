const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const WHOLE_NUMBER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** "4 Mar" for a full date, "Mar" when only the month is known. */
export function formatDate(date: string | null): string {
  if (!date) return "undated";
  const isMonthOnly = date.length === 7;
  return (isMonthOnly ? MONTH : DAY).format(new Date(isMonthOnly ? `${date}-01` : date));
}

export function formatMonth(month: string): string {
  return MONTH.format(new Date(`${month}-01`));
}

export function formatNumber(value: number): string {
  return WHOLE_NUMBER.format(value);
}
