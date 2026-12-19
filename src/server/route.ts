import type { z } from "zod";
import { PublicError } from "./errors";
import { isRateLimited } from "./rate-limit";

const MAX_BODY_BYTES = 1_500_000;

/** Blocks other websites from spending this server's Gemini quota through a visitor's browser. */
function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && URL.parse(origin)?.host !== host) {
    throw new PublicError(403, "Requests from other websites aren't allowed.");
  }
}

function assertWithinRateLimit(request: Request): void {
  const clientId = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (isRateLimited(clientId)) {
    throw new PublicError(429, "That's a lot of requests. Wait a minute, then try again.");
  }
}

async function readJson(request: Request): Promise<unknown> {
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
    throw new PublicError(413, "That's too much data for one go. Exclude some entries and try again.");
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new PublicError(400, "The request wasn't valid JSON.");
  }
}

/** Wraps an analyst function with the checks every AI route needs. */
export function createRoute<Schema extends z.ZodType, Result>(
  schema: Schema,
  run: (input: z.infer<Schema>) => Promise<Result>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      assertSameOrigin(request);
      assertWithinRateLimit(request);
      const input = schema.safeParse(await readJson(request));
      if (!input.success) {
        throw new PublicError(400, input.error.issues[0]?.message ?? "The request wasn't valid.");
      }
      return Response.json(await run(input.data));
    } catch (error) {
      if (error instanceof PublicError) {
        return Response.json({ error: error.message }, { status: error.status });
      }
      console.error("Unexpected route error", { name: (error as Error)?.name });
      return Response.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };
}
