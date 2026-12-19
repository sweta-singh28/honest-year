import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { PublicError } from "@/server/errors";
import { createRoute } from "@/server/route";
import { requests } from "@/server/schemas";
import { makeEntry, profile } from "./helpers";

const schema = z.object({ name: z.string().min(1, "Add a name.") });

function post(body: string, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost:3000/api/test", {
    method: "POST",
    body,
    headers: { host: "localhost:3000", ...headers },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createRoute", () => {
  const run = vi.fn(async ({ name }: { name: string }) => ({ greeting: `Hello ${name}` }));
  const route = createRoute(schema, run);
  const validBody = JSON.stringify({ name: "Asha" });

  it("returns the result for a valid same-origin request", async () => {
    const response = await route(post(validBody, { origin: "http://localhost:3000" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ greeting: "Hello Asha" });
  });

  it.each([
    ["invalid JSON", post("{oops"), 400, "valid JSON"],
    ["a body that fails the schema", post('{"name":""}'), 400, "Add a name."],
    ["a request from another website", post(validBody, { origin: "https://evil.example" }), 403, "other websites"],
    ["an opaque origin", post(validBody, { origin: "null" }), 403, "other websites"],
    ["an oversized body", post(JSON.stringify({ name: "a".repeat(1_500_000) })), 413, "too much data"],
  ])("rejects %s without running the handler", async (_, request, status, message) => {
    run.mockClear();
    const response = await route(request);
    expect(response.status).toBe(status);
    expect((await response.json()).error).toContain(message);
    expect(run).not.toHaveBeenCalled();
  });

  it("passes a PublicError's status and message through", async () => {
    const failing = createRoute(schema, async () => {
      throw new PublicError(503, "The AI isn't set up yet.");
    });
    const response = await failing(post(validBody));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "The AI isn't set up yet." });
  });

  it("hides and does not log the message of an unexpected error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = createRoute(schema, async () => {
      throw new Error("secret diary text");
    });
    const response = await failing(post(validBody));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });

  it("limits how often one client can call", async () => {
    const statuses: number[] = [];
    for (let call = 0; call < 16; call += 1) {
      statuses.push((await route(post(validBody, { "x-forwarded-for": "203.0.113.7" }))).status);
    }
    expect(statuses.slice(0, 15).every((status) => status === 200)).toBe(true);
    expect(statuses[15]).toBe(429);
  });
});

describe("request schemas", () => {
  const storyWith = (visibility: "shareable" | "private" | "excluded") =>
    requests.story.safeParse({ profile, entries: [makeEntry({ visibility })], highlights: [], tone: "warm" });
  const analyzeWith = (visibility: "shareable" | "private" | "excluded") =>
    requests.analyze.safeParse({ profile, entries: [makeEntry({ visibility })] });

  it("accepts only shareable entries in a story", () => {
    expect(storyWith("shareable").success).toBe(true);
    expect(storyWith("private").error?.issues[0].message).toContain("Only shareable entries");
    expect(storyWith("excluded").success).toBe(false);
  });

  it("accepts private but not excluded entries for analysis", () => {
    expect(analyzeWith("private").success).toBe(true);
    expect(analyzeWith("excluded").error?.issues[0].message).toContain("Excluded entries");
  });
});
