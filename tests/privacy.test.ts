import { describe, expect, it } from "vitest";
import {
  entriesForAi,
  mentionsPrivateTerm,
  parsePrivateTerms,
  shareableEntries,
  shareableFingerprint,
  storyHighlights,
  withholdPrivateTerms,
} from "@/lib/privacy";
import type { Story } from "@/lib/types";
import { makeEntry, makeInsight } from "./helpers";

const entries = [
  makeEntry({ id: "E1", text: "Finished the book." }),
  makeEntry({ id: "E2", text: "Therapy session.", visibility: "private" }),
  makeEntry({ id: "E3", text: "Old address.", visibility: "excluded" }),
  makeEntry({ id: "E4", text: "Coffee with Ana." }),
];
const idsOf = (list: { id: string }[]) => list.map((entry) => entry.id);

describe("which entries can be used", () => {
  it("leaves private, excluded and private-word entries out of the story", () => {
    expect(idsOf(shareableEntries(entries, ["ana"]))).toEqual(["E1"]);
  });

  it("keeps only excluded entries away from the AI", () => {
    expect(idsOf(entriesForAi(entries))).toEqual(["E1", "E2", "E4"]);
  });
});

describe("private words", () => {
  it("splits on commas and new lines, dropping blanks, duplicates and single letters", () => {
    expect(parsePrivateTerms("Ana, Acme Corp\nAna,, x")).toEqual(["Ana", "Acme Corp"]);
  });

  it.each([
    ["Lunch with ANA.", "Ana", true],
    ["Ana's birthday", "Ana", true],
    ["Ate a banana", "Ana", false],
    ["Invoice from Acme (UK)", "Acme (UK)", true],
    ["आज राम से मिला", "राम", true],
    ["Встретил Анну", "Анна", false],
    ["Видел: Анна, Пётр", "анна", true],
    ["रामायण पढ़ी", "राम", false],
  ])("in %j, %j is mentioned: %s", (text, term, expected) => {
    expect(mentionsPrivateTerm(text, [term])).toBe(expected);
  });
});

describe("storyHighlights", () => {
  const shareable = shareableEntries(entries, []);

  it("drops highlights that cite anything non-shareable, are dismissed or have no evidence", () => {
    const insights = [
      makeInsight({ id: "I1", evidenceIds: ["E1", "E4"] }),
      makeInsight({ id: "I2", evidenceIds: ["E1", "E2"] }),
      makeInsight({ id: "I3", evidenceIds: ["E1"], status: "dismissed" }),
      makeInsight({ id: "I4", evidenceIds: [] }),
    ];
    expect(storyHighlights(insights, shareable).map((highlight) => highlight.evidenceIds)).toEqual([["E1", "E4"]]);
  });

  it("carries no wording from the insight", () => {
    const [highlight] = storyHighlights([makeInsight({ evidenceIds: ["E1"] })], shareable);
    expect(highlight).toEqual({ kind: "pattern", evidenceIds: ["E1"] });
  });
});

describe("shareableFingerprint", () => {
  const original = shareableFingerprint(entries, []);

  it("changes when an entry's visibility changes", () => {
    const changed = entries.map((entry) => (entry.id === "E1" ? { ...entry, visibility: "private" as const } : entry));
    expect(shareableFingerprint(changed, [])).not.toBe(original);
  });

  it("changes when a private word is added, but not when words are reordered", () => {
    expect(shareableFingerprint(entries, ["Ana"])).not.toBe(original);
    expect(shareableFingerprint(entries, ["Ana", "Bo"])).toBe(shareableFingerprint(entries, ["Bo", "Ana"]));
  });
});

describe("withholdPrivateTerms", () => {
  const story: Story = {
    title: "A year of small steps",
    opening: "It began quietly.",
    chapters: [
      { heading: "Spring", body: "I read more.", evidenceIds: ["E1"] },
      { heading: "Summer", body: "Coffee with Ana changed things.", evidenceIds: ["E4"] },
    ],
    closing: "Thank you, Ana.",
  };

  it("drops the parts that leak and counts them", () => {
    const result = withholdPrivateTerms(story, ["Ana"]);
    expect(result.story).toEqual({ ...story, chapters: [story.chapters[0]], closing: "" });
    expect(result.withheld).toBe(2);
  });

  it("leaves a safe story untouched", () => {
    expect(withholdPrivateTerms(story, ["Priya"])).toEqual({ story, withheld: 0 });
  });
});
