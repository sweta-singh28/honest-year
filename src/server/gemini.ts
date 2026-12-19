import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { PublicError } from "./errors";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_FALLBACK_MODEL = "gemini-3.8-flash";
/** Three attempts and two pauses must fit inside the routes' 60-second limit. */
const ATTEMPT_TIMEOUT_MS = 18_000;
const PAUSE_BETWEEN_ATTEMPTS_MS = 1_000;

export interface PromptParts {
  system: string;
  prompt: string;
}

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new PublicError(503, "The AI isn't set up yet. Add GEMINI_API_KEY on the server, then try again.");
  }
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

function toGeminiSchema(schema: z.ZodType): Record<string, unknown> {
  const jsonSchema: Record<string, unknown> = { ...z.toJSONSchema(schema) };
  delete jsonSchema.$schema;
  return jsonSchema;
}

async function attempt<T>(model: string, parts: PromptParts, schema: z.ZodType<T>): Promise<T> {
  const response = await getClient().models.generateContent({
    model,
    contents: parts.prompt,
    config: {
      systemInstruction: parts.system,
      responseMimeType: "application/json",
      responseJsonSchema: toGeminiSchema(schema),
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      abortSignal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
    },
  });
  return schema.parse(JSON.parse(response.text ?? ""));
}

/**
 * Asks Gemini for JSON that matches the schema. If the main model is busy, slow or
 * returns something unusable, it gets a second try, then the fallback model gets one.
 */
export async function generateStructured<T>(parts: PromptParts, schema: z.ZodType<T>): Promise<T> {
  const mainModel = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL;

  for (const [index, model] of [mainModel, mainModel, fallbackModel].entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_BETWEEN_ATTEMPTS_MS));
    try {
      return await attempt(model, parts, schema);
    } catch (error) {
      if (error instanceof PublicError) throw error;
      // Log the kind of failure only: messages can contain the user's private entries.
      const { name, status } = error as { name?: string; status?: number };
      console.error("Gemini attempt failed", { model, name, status });
    }
  }
  throw new PublicError(502, "The AI couldn't answer just now. Your data is safe, so please try again in a moment.");
}
