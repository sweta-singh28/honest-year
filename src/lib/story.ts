import type { Story } from "./types";

/** The version people share. It leaves out evidence IDs, which only mean something inside the app. */
export function storyToMarkdown(story: Story): string {
  const chapters = story.chapters.map(({ heading, body }) => `## ${heading}\n\n${body}`);
  return [`# ${story.title}`, story.opening, ...chapters, story.closing].filter(Boolean).join("\n\n");
}
