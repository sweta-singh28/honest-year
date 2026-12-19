import { useState } from "react";
import { assignIds, parseFile } from "@/lib/parse";
import type { Entry } from "@/lib/types";
import { useYear } from "./year-context";

const SAMPLE_FILES = ["journal-2026.md", "calendar-2026.ics", "expenses-2026.csv", "project-log-2026.md"];

export interface TextFile {
  name: string;
  content: string;
}

async function fetchSample(name: string): Promise<TextFile> {
  const response = await fetch(`/sample/${name}`);
  if (!response.ok) throw new Error("The sample year couldn't be loaded. Please try again.");
  return { name, content: await response.text() };
}

/** Turns files into entries in the browser and reports what was found in each one. */
export function useImport() {
  const { state, dispatch } = useYear();
  const [messages, setMessages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const addFiles = (files: TextFile[]) => {
    const added: Entry[] = [];
    const notes: string[] = [];
    for (const { name, content } of files) {
      const { entries, warnings } = parseFile(name, content);
      added.push(...assignIds(entries, name, [...state.entries, ...added]));
      notes.push(`${name}: ${entries.length} entries found.`, ...warnings);
    }
    if (added.length > 0) dispatch({ type: "entriesAdded", entries: added });
    setMessages(notes);
    setError(added.length > 0 ? null : "No entries found. Check that the file isn't empty and try again.");
  };

  const loadSample = async () => {
    try {
      addFiles(await Promise.all(SAMPLE_FILES.map(fetchSample)));
    } catch (failure) {
      setError((failure as Error).message);
    }
  };

  return { addFiles, loadSample, messages, error, setError };
}
