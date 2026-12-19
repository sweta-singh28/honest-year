"use client";

import { useMemo, useState } from "react";
import { selectForModel } from "@/lib/evidence";
import {
  parsePrivateTerms,
  shareableEntries,
  shareableFingerprint,
  storyHighlights,
  withholdPrivateTerms,
} from "@/lib/privacy";
import { storyToMarkdown } from "@/lib/story";
import { STORY_TONES, type Story, type StoryTone } from "@/lib/types";
import { useRequest } from "@/state/use-request";
import { useYear } from "@/state/year-context";
import { Button, ErrorMessage, Notice, Progress, SectionIntro } from "./ui";
import type { StepProps } from "./workspace";

const TONE_LABELS: Record<StoryTone, string> = {
  warm: "Warm, for friends and family",
  plain: "Plain, for colleagues",
  playful: "Playful, for social posts",
};

export function StoryStep({ goTo }: StepProps) {
  const { state, dispatch } = useYear();
  const { send, isPending, error } = useRequest<Story>("/api/story");
  const [tone, setTone] = useState<StoryTone>("warm");
  const { entries, privateTerms, profile, analysis, story: saved } = state;

  const terms = useMemo(() => parsePrivateTerms(privateTerms), [privateTerms]);
  const shareable = useMemo(
    () => selectForModel(shareableEntries(entries, terms), profile.year).selected,
    [entries, terms, profile.year],
  );
  const fingerprint = useMemo(() => shareableFingerprint(entries, terms), [entries, terms]);
  const isOutdated = saved !== null && saved.fingerprint !== fingerprint;
  const leftOut = entries.length - shareable.length;

  const writeStory = async () => {
    const result = await send({
      // The name may itself be a private word, so the story writer never gets it.
      profile: { ...profile, name: "" },
      entries: shareable,
      highlights: storyHighlights(analysis?.insights ?? [], shareable),
      tone,
    });
    if (result) dispatch({ type: "storyWritten", story: { ...withholdPrivateTerms(result, terms), fingerprint } });
  };

  return (
    <section>
      <SectionIntro title="Your shareable story">
        The story writer only receives entries you left shareable. It never sees private ones, so it can&apos;t hint at
        them.
      </SectionIntro>

      <div className="card mb-6">
        <p className="mb-4">
          <span className="font-semibold">{shareable.length} entries</span> can be used and{" "}
          <span className="font-semibold text-private">{leftOut} are left out</span>.{" "}
          <button type="button" className="text-accent underline" onClick={() => goTo("evidence")}>
            Change what&apos;s private
          </button>
        </p>
        <label className="label" htmlFor="tone">
          Tone
        </label>
        <select
          id="tone"
          className="field mb-4 sm:max-w-xs"
          value={tone}
          onChange={(event) => setTone(event.target.value as StoryTone)}
        >
          {STORY_TONES.map((option) => (
            <option key={option} value={option}>
              {TONE_LABELS[option]}
            </option>
          ))}
        </select>
        <div>
          <Button onClick={writeStory} isBusy={isPending} disabled={shareable.length === 0}>
            {saved ? "Write it again" : "Write my story"}
          </Button>
        </div>
        <Progress isActive={isPending}>Writing your story.</Progress>
        <ErrorMessage>{error}</ErrorMessage>
      </div>

      {saved && isOutdated && (
        <Notice>Your privacy choices or entries changed, so the old story is hidden. Write it again before sharing.</Notice>
      )}
      {saved && !isOutdated && <StoryView story={saved.story} withheld={saved.withheld} />}
    </section>
  );
}

function StoryView({ story, withheld }: { story: Story; withheld: number }) {
  const [copyStatus, setCopyStatus] = useState("");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(storyToMarkdown(story));
      setCopyStatus("Story copied.");
    } catch {
      setCopyStatus("Your browser blocked copying. Use Download instead.");
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([storyToMarkdown(story)], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "year-in-review.md";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <article className="card px-6 py-10 sm:px-12">
        <div className="mx-auto max-w-2xl text-lg leading-relaxed">
          <h3 className="mb-5 text-4xl font-extrabold">{story.title}</h3>
          <p className="mb-8">{story.opening}</p>
          {story.chapters.map((chapter) => (
            <section key={chapter.heading} className="mb-8">
              <h4 className="mb-2 font-display text-2xl font-bold">{chapter.heading}</h4>
              <p>{chapter.body}</p>
            </section>
          ))}
          <p>{story.closing}</p>
        </div>
      </article>
      {withheld > 0 && (
        <p className="mt-3 text-private">{withheld} part(s) were removed because they contained a private word.</p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button onClick={copy}>Copy story</Button>
        <Button variant="secondary" onClick={download}>
          Download
        </Button>
        <p role="status" className="text-muted">
          {copyStatus}
        </p>
      </div>
    </>
  );
}
