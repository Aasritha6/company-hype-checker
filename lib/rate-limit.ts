const WINDOW_MS = 60_000;
const MAX_LIVE_SCANS = 5;

/** Times of recent live scans per IP address. Kept in memory, so each server instance counts alone. */
const recentScans = new Map<string, number[]>();

export function allowLiveScan(ip: string, now = Date.now()): boolean {
  for (const [key, times] of recentScans) {
    const recent = times.filter((time) => now - time < WINDOW_MS);
    if (recent.length > 0) recentScans.set(key, recent);
    else recentScans.delete(key);
  }

  const mine = recentScans.get(ip) ?? [];
  if (mine.length >= MAX_LIVE_SCANS) return false;
  recentScans.set(ip, [...mine, now]);
  return true;
}
