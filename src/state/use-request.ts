"use client";

import { useCallback, useState } from "react";

const OFFLINE_MESSAGE = "Couldn't reach the server. Check your connection and try again.";

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(OFFLINE_MESSAGE);
  }
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    const message = (result as { error?: string } | null)?.error;
    throw new Error(message ?? "The server didn't answer properly. Please try again.");
  }
  return result as T;
}

/** Tracks one AI request: whether it is running, and what went wrong if it failed. */
export function useRequest<T>(path: string) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (body: unknown): Promise<T | null> => {
      setIsPending(true);
      setError(null);
      try {
        return await postJson<T>(path, body);
      } catch (failure) {
        setError((failure as Error).message);
        return null;
      } finally {
        setIsPending(false);
      }
    },
    [path],
  );

  return { send, isPending, error };
}
