import { describe, expect, it } from "vitest";
import { parseCsv, readNumber } from "@/lib/parse/csv";
import { readLeadingDate } from "@/lib/parse/dates";
import { parseIcs } from "@/lib/parse/ics";
import { assignIds, parseFile } from "@/lib/parse/index";
import { parseText, splitLongText } from "@/lib/parse/text";
import { entrySchema } from "@/lib/types";
import { makeEntry } from "./helpers";

describe("readLeadingDate", () => {
  it.each([
    ["2026-03-04", "2026-03-04"],
    ["2026-03-04T09:30:00Z", "2026-03-04"],
    ["4 March 2026", "2026-03-04"],
    ["4th Mar 2026", "2026-03-04"],
    ["March 4, 2026", "2026-03-04"],
    ["04/03/2026", "2026-03-04"],
    ["03/25/2026", "2026-03-25"],
    ["2026-03", "2026-03"],
    ["March 2026", "2026-03"],
  ])("reads %s as %s", (line, expected) => {
    expect(readLeadingDate(line)?.date).toBe(expected);
  });

  it.each(["2026-02-30", "31 April 2026", "February 29, 2026", "32/13/2026", "2026-13", "No date here"])(
    "rejects %s",
    (line) => {
      expect(readLeadingDate(line)).toBeNull();
    },
  );

  it("returns the text after the date", () => {
    expect(readLeadingDate("4 March 2026 - Started the new job")?.rest).toBe("Started the new job");
  });

  it("keeps a number that follows the date", () => {
    expect(readLeadingDate("2026-03-04 3 interviews today")?.rest).toBe("3 interviews today");
  });

  it("does not mistake an ordinary word for a month", () => {
    expect(readLeadingDate("Marathon 2026 sign-up opened")).toBeNull();
  });
});

describe("parseText", () => {
  it("applies a date heading to every paragraph until the next date", () => {
    const entries = parseText("# 4 March 2026\n\nFirst.\n\nSecond.\n\n# 5 March 2026\n\nThird.", "journal");
    expect(entries.map(({ date, text }) => [date, text])).toEqual([
      ["2026-03-04", "First."],
      ["2026-03-04", "Second."],
      ["2026-03-05", "Third."],
    ]);
  });

  it("makes each bullet its own entry and joins wrapped lines", () => {
    const entries = parseText("2026-03-04\n- Ran 5k\n- Called home\n  and talked for an hour", "journal");
    expect(entries.map((entry) => entry.text)).toEqual(["Ran 5k", "Called home and talked for an hour"]);
  });

  it("prefixes entries with their subheading", () => {
    const [entry] = parseText("# 2026-03-04\n\n## Went well\n\nShipped the beta.", "project");
    expect(entry).toMatchObject({ date: "2026-03-04", kind: "project", text: "Went well: Shipped the beta." });
  });

  it("ends a dated section at an undated heading of the same or higher level", () => {
    const entries = parseText("## 4 March 2026\n\n### Work\n\nShipped.\n\n## Ideas\n\nLearn to sail.", "journal");
    expect(entries.map(({ date, text }) => [date, text])).toEqual([
      ["2026-03-04", "Work: Shipped."],
      [null, "Ideas: Learn to sail."],
    ]);
  });

  it("ends a date from an ordinary line at any undated heading", () => {
    const entries = parseText("2026-03-04: Shipped.\n\n###### Ideas\n\nLearn to sail.", "journal");
    expect(entries.map(({ date, text }) => [date, text])).toEqual([
      ["2026-03-04", "Shipped."],
      [null, "Ideas: Learn to sail."],
    ]);
  });

  it("ignores markdown divider lines", () => {
    const entries = parseText("2026-03-04\n\nFirst.\n\n---\n\nSecond.", "journal");
    expect(entries.map((entry) => entry.text)).toEqual(["First.", "Second."]);
  });

  it("splits long text without losing any of it", () => {
    const text = Array.from({ length: 80 }, (_, index) => `Sentence number ${index} happened.`).join(" ");
    const parts = splitLongText(text, 200);
    expect(parts.every((part) => part.length <= 200)).toBe(true);
    expect(parts.join(" ")).toBe(text);
  });

  it("splits a single word that is longer than the limit", () => {
    expect(splitLongText("a".repeat(25), 10).join("")).toBe("a".repeat(25));
  });
});

describe("parseCsv", () => {
  it("reads quoted commas and currency symbols", () => {
    const { entries, warnings } = parseCsv('Date,Item,Amount\n2026-03-04,"Dinner, with team","₹1,250.50"');
    expect(warnings).toEqual([]);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ date: "2026-03-04", kind: "expense", amount: 1250.5 });
    expect(entries[0].text).toContain("Dinner, with team");
  });

  it.each([
    ["$40", 40],
    ["(300)", 300],
    ["-12.5", 12.5],
    ["Rs. 1,250", 1250],
    ["₹500/-", 500],
    ["n/a", null],
    [undefined, null],
  ])("reads the amount %s as %s", (value, expected) => {
    expect(readNumber(value)).toBe(expected);
  });

  it("converts minutes to hours", () => {
    const { entries } = parseCsv("start_date,activity,duration_minutes\n2026-03-04,Run,90");
    expect(entries[0]).toMatchObject({ date: "2026-03-04", kind: "activity", hours: 1.5, amount: null });
  });

  it("reads a clock-style duration as hours and minutes", () => {
    const { entries } = parseCsv("Date,Activity,Duration\n2026-03-04,Run,1:30");
    expect(entries[0].hours).toBe(1.5);
  });

  it("warns when there is no date column", () => {
    const { entries, warnings } = parseCsv("Item,Amount\nBooks,20");
    expect(entries[0].date).toBeNull();
    expect(warnings).toEqual([expect.stringContaining("No date column")]);
  });
});

describe("parseIcs", () => {
  const event = (...lines: string[]) =>
    ["BEGIN:VCALENDAR", "BEGIN:VEVENT", ...lines, "END:VEVENT", "END:VCALENDAR"].join("\r\n");

  it("joins folded lines and unescapes commas", () => {
    const { entries } = parseIcs(event("DTSTART:20260304T090000Z", "SUMMARY:Lunch\\, then a long pla", " nning session"));
    expect(entries[0].text).toBe("Lunch, then a long planning session");
  });

  it("gives timed events hours and puts the local time in the text", () => {
    const { entries } = parseIcs(
      event("DTSTART;TZID=Asia/Kolkata:20260304T090000", "DTEND;TZID=Asia/Kolkata:20260304T103000", "SUMMARY:Review"),
    );
    expect(entries[0]).toMatchObject({
      date: "2026-03-04",
      kind: "calendar",
      text: "Review, 09:00 to 10:30",
      hours: 1.5,
    });
  });

  it("labels times that are in UTC", () => {
    const { entries } = parseIcs(event("DTSTART:20260304T190000Z", "DTEND:20260304T220000Z", "SUMMARY:Design review"));
    expect(entries[0]).toMatchObject({ text: "Design review, 19:00 UTC to 22:00 UTC", hours: 3 });
  });

  it("gives all-day events no hours and no time", () => {
    const { entries } = parseIcs(
      event("DTSTART;VALUE=DATE:20260304", "DTEND;VALUE=DATE:20260305", "SUMMARY:Holiday"),
    );
    expect(entries[0]).toMatchObject({ date: "2026-03-04", text: "Holiday", hours: null });
  });

  it("warns that repeating events are counted once", () => {
    const { entries, warnings } = parseIcs(event("DTSTART:20260304T090000Z", "RRULE:FREQ=WEEKLY", "SUMMARY:Standup"));
    expect(entries).toHaveLength(1);
    expect(entries[0].text).toBe("Standup (repeating)");
    expect(warnings).toEqual([expect.stringContaining("1 repeating event")]);
  });

  it("turns an event with a blank title into an entry the server accepts", () => {
    const { entries } = parseIcs(event("DTSTART:20260304T090000Z", "SUMMARY:"));
    const [entry] = assignIds(entries, "calendar.ics", []);
    expect(entrySchema.safeParse(entry).success).toBe(true);
  });
});

describe("parseFile", () => {
  it("uses the file name to tell project logs from journals", () => {
    expect(parseFile("sprint-retro.md", "Shipped.").entries[0].kind).toBe("project");
    expect(parseFile("diary.TXT", "Rested.").entries[0].kind).toBe("journal");
  });

  it("explains which files are supported", () => {
    const { entries, warnings } = parseFile("photo.png", "binary");
    expect(entries).toEqual([]);
    expect(warnings).toEqual([expect.stringMatching(/photo\.png isn't supported.*\.csv/)]);
  });
});

describe("assignIds", () => {
  const drafts = parseText("First.\n\nSecond.", "journal");

  it("starts at E1 and marks entries shareable", () => {
    const entries = assignIds(drafts, "diary.md", []);
    expect(entries.map((entry) => entry.id)).toEqual(["E1", "E2"]);
    expect(entries[0]).toMatchObject({ source: "diary.md", visibility: "shareable" });
  });

  it("continues after the highest existing ID", () => {
    const existing = [makeEntry({ id: "E9" }), makeEntry({ id: "E4" })];
    expect(assignIds(drafts, "diary.md", existing).map((entry) => entry.id)).toEqual(["E10", "E11"]);
  });
});
