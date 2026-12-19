import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const generateContent = vi.hoisted(() => vi.fn());

vi.mock("@google/genai", () => ({
  ThinkingLevel: { LOW: "LOW" },
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import { generateStructured } from "@/server/gemini";

const schema = z.object({ answer: z.string() });
const good = { text: JSON.stringify({ answer: "March" }) };

/** Runs a request without waiting for the real pauses between attempts. */
async function run() {
  const result = generateStructured({ system: "s", prompt: "p" }, schema).catch((error: unknown) => error);
  await vi.runAllTimersAsync();
  return result;
}

const modelsTried = () => generateContent.mock.calls.map(([request]) => request.model);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("GEMINI_MODEL", "main");
  vi.stubEnv("GEMINI_FALLBACK_MODEL", "backup");
  generateContent.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("generateStructured", () => {
  it("retries the main model after a brief failure", async () => {
    generateContent.mockRejectedValueOnce(new Error("busy")).mockResolvedValueOnce(good);
    expect(await run()).toEqual({ answer: "March" });
    expect(modelsTried()).toEqual(["main", "main"]);
  });

  it("uses the fallback model when the main model keeps returning unusable replies", async () => {
    generateContent
      .mockResolvedValueOnce({ text: "not json" })
      .mockResolvedValueOnce({ text: '{"wrong":1}' })
      .mockResolvedValueOnce(good);
    expect(await run()).toEqual({ answer: "March" });
    expect(modelsTried()).toEqual(["main", "main", "backup"]);
  });

  it("gives a friendly error after three failures", async () => {
    generateContent.mockRejectedValue(new Error("busy"));
    expect(await run()).toMatchObject({ status: 502 });
    expect(generateContent).toHaveBeenCalledTimes(3);
  });

  it("says the key is missing without calling Gemini", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.resetModules();
    const fresh = await import("@/server/gemini");
    const error = await fresh.generateStructured({ system: "s", prompt: "p" }, schema).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 503 });
    expect(generateContent).not.toHaveBeenCalled();
  });
});
