import type { Entry, Insight, Story, StoryChapter } from "./types";

export function parsePrivateTerms(input: string): string[] {
  const terms = input.split(/[,\n]/).map((term) => term.trim());
  return [...new Set(terms.filter((term) => term.length > 1))];
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Matches whole words in any script, so "Ana" does not match "banana". */
export function mentionsPrivateTerm(text: string, terms: string[]): boolean {
  return terms.some((term) =>
    new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{M}\\p{N}])`, "iu").test(text),
  );
}

export function isShareable(entry: Entry, terms: string[]): boolean {
  return entry.visibility === "shareable" && !mentionsPrivateTerm(entry.text, terms);
}

export function shareableEntries(entries: Entry[], terms: string[]): Entry[] {
  return entries.filter((entry) => isShareable(entry, terms));
}

/** Entries the AI may read for the user's own insights. Excluded entries never leave the browser. */
export function entriesForAi(entries: Entry[]): Entry[] {
  return entries.filter((entry) => entry.visibility !== "excluded");
}

export interface Highlight {
  kind: Insight["kind"];
  evidenceIds: string[];
}

/**
 * Tells the story writer which shareable entries mattered, without the insight's
 * wording. Insight text was written with private entries in view, so it could hint at them.
 */
export function storyHighlights(insights: Insight[], shareable: Entry[]): Highlight[] {
  const allowed = new Set(shareable.map((entry) => entry.id));
  return insights
    .filter((insight) => insight.status !== "dismissed")
    .filter((insight) => insight.evidenceIds.length > 0 && insight.evidenceIds.every((id) => allowed.has(id)))
    .map(({ kind, evidenceIds }) => ({ kind, evidenceIds }));
}

/** Changes whenever the shareable set changes, so an outdated story can't be shared by mistake. */
export function shareableFingerprint(entries: Entry[], terms: string[]): string {
  const ids = shareableEntries(entries, terms).map((entry) => entry.id);
  return `${ids.join(",")}|${[...terms].sort().join(",")}`;
}

/** Last safety net: drops any part of a finished story that still contains a private word. */
export function withholdPrivateTerms(story: Story, terms: string[]): { story: Story; withheld: number } {
  const isSafe = (text: string) => !mentionsPrivateTerm(text, terms);
  const isSafeChapter = (chapter: StoryChapter) => isSafe(`${chapter.heading} ${chapter.body}`);

  const safeStory: Story = {
    title: isSafe(story.title) ? story.title : "My year in review",
    opening: isSafe(story.opening) ? story.opening : "",
    chapters: story.chapters.filter(isSafeChapter),
    closing: isSafe(story.closing) ? story.closing : "",
  };
  const withheld =
    story.chapters.length -
    safeStory.chapters.length +
    [story.title, story.opening, story.closing].filter((text) => !isSafe(text)).length;
  return { story: safeStory, withheld };
}
