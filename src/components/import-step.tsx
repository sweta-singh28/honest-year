"use client";

import { FileUp } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { assignIds, parseFile, SUPPORTED_EXTENSIONS } from "@/lib/parse";
import type { Entry, Profile } from "@/lib/types";
import { useYear } from "@/state/year-context";
import { Button, ErrorMessage, Notice, SectionIntro } from "./ui";
import type { StepProps } from "./workspace";

const MAX_FILE_BYTES = 2_000_000;
const SAMPLE_FILES = ["journal-2026.md", "calendar-2026.ics", "expenses-2026.csv", "project-log-2026.md"];

const PASTE_TYPES = [
  { fileName: "Pasted journal.txt", label: "Journal or notes" },
  { fileName: "Pasted project log.txt", label: "Project log or retrospective" },
  { fileName: "Pasted table.csv", label: "CSV with a header row" },
] as const;

interface TextFile {
  name: string;
  content: string;
}

async function fetchSample(name: string): Promise<TextFile> {
  const response = await fetch(`/sample/${name}`);
  if (!response.ok) throw new Error("The sample year couldn't be loaded. Please try again.");
  return { name, content: await response.text() };
}

export function ImportStep({ goTo }: StepProps) {
  const { state, dispatch } = useYear();
  const [messages, setMessages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [pasteType, setPasteType] = useState<string>(PASTE_TYPES[0].fileName);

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

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const files = [...(input.files ?? [])];
    const tooBig = files.find((file) => file.size > MAX_FILE_BYTES);
    if (tooBig) {
      setError(`${tooBig.name} is over 2 MB. Split it into smaller files.`);
    } else {
      addFiles(await Promise.all(files.map(async (file) => ({ name: file.name, content: await file.text() }))));
    }
    input.value = "";
  };

  const handlePaste = (event: FormEvent) => {
    event.preventDefault();
    addFiles([{ name: pasteType, content: pasted }]);
    setPasted("");
  };

  const loadSample = async () => {
    try {
      addFiles(await Promise.all(SAMPLE_FILES.map(fetchSample)));
    } catch (failure) {
      setError((failure as Error).message);
    }
  };

  const updateProfile = (profile: Partial<Profile>) => dispatch({ type: "profileChanged", profile });

  return (
    <section>
      <SectionIntro title="What happened this year?">
        Add anything that recorded it: journals, calendar exports, expenses, activity logs, project notes or
        retrospectives. Files are read in your browser. Nothing goes to the AI until you ask for insights.
      </SectionIntro>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="card">
          <h3 className="text-xl font-bold">Upload files</h3>
          <p className="mb-4 mt-1 text-muted">Accepts {SUPPORTED_EXTENSIONS.join(", ")}, up to 2 MB each.</p>
          <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-muted p-4 text-center font-semibold focus-within:border-accent hover:bg-sunken">
            <FileUp aria-hidden className="size-6" />
            Choose files
            <input
              type="file"
              multiple
              accept={SUPPORTED_EXTENSIONS.join(",")}
              onChange={handleUpload}
              className="sr-only"
            />
          </label>
          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-3">Just looking? Try the fictional 2026 of Asha, a product designer in Pune.</p>
            <Button variant="secondary" onClick={loadSample}>
              Load sample year
            </Button>
          </div>
        </div>

        <form className="card" onSubmit={handlePaste}>
          <h3 className="mb-4 text-xl font-bold">Or paste text</h3>
          <label className="label" htmlFor="paste-type">
            What is it?
          </label>
          <select
            id="paste-type"
            className="field mb-4"
            value={pasteType}
            onChange={(event) => setPasteType(event.target.value)}
          >
            {PASTE_TYPES.map(({ fileName, label }) => (
              <option key={fileName} value={fileName}>
                {label}
              </option>
            ))}
          </select>
          <label className="label" htmlFor="paste-text">
            Text
          </label>
          <textarea
            id="paste-text"
            className="field mb-4"
            rows={5}
            required
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            placeholder="4 March 2026: Third late call this week..."
          />
          <Button type="submit" variant="secondary">
            Add text
          </Button>
        </form>
      </div>

      <div role="status" className="mt-5">
        {messages.length > 0 && (
          <Notice>
            <ul>
              {messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </Notice>
        )}
      </div>
      <ErrorMessage>{error}</ErrorMessage>

      {state.entries.length > 0 && (
        <div className="card mt-5">
          <h3 className="mb-4 text-xl font-bold">Whose year is it?</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="subject">
                This year belongs to
              </label>
              <select
                id="subject"
                className="field"
                value={state.profile.subject}
                onChange={(event) => updateProfile({ subject: event.target.value as Profile["subject"] })}
              >
                <option value="person">Me</option>
                <option value="team">My team</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="name">
                Name (optional)
              </label>
              <input
                id="name"
                className="field"
                maxLength={60}
                value={state.profile.name}
                onChange={(event) => updateProfile({ name: event.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="year">
                Year to review
              </label>
              <input
                id="year"
                type="number"
                min={1970}
                max={2100}
                className="field"
                value={state.profile.year}
                onChange={(event) => updateProfile({ year: event.target.valueAsNumber || state.profile.year })}
              />
            </div>
          </div>
          <div className="mt-5">
            <Button onClick={() => goTo("evidence")}>Check {state.entries.length} entries</Button>
          </div>
        </div>
      )}
    </section>
  );
}
