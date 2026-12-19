const WINDOW_MS = 60_000;
const MAX_REQUESTS = 15;
const MAX_TRACKED_CLIENTS = 5_000;

interface Window {
  startedAt: number;
  count: number;
}

const windows = new Map<string, Window>();

/** Fixed-window limit per client. Held in memory, so each server instance counts separately. */
export function isRateLimited(clientId: string, now: number = Date.now()): boolean {
  const current = windows.get(clientId);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    if (windows.size >= MAX_TRACKED_CLIENTS) windows.clear();
    windows.set(clientId, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > MAX_REQUESTS;
}
