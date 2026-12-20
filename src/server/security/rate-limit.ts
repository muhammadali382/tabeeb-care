import "server-only";
import type { NextRequest } from "next/server";

interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  __tabeebcareRateLimitStore?: Map<string, BucketEntry>;
};

const store =
  globalForRateLimit.__tabeebcareRateLimitStore ??
  (globalForRateLimit.__tabeebcareRateLimitStore = new Map<string, BucketEntry>());

const SWEEP_THRESHOLD = 2_000;
const SWEEP_INTERVAL_MS = 60_000;
let nextSweep = 0;

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - windowMs;

  // Login, upload and care requests have different windows. Only discard a
  // bucket after its last accepted request has aged out of its own window.
  if (store.size >= SWEEP_THRESHOLD && now >= nextSweep) {
    nextSweep = now + SWEEP_INTERVAL_MS;
    for (const [k, entry] of store.entries()) {
      if (entry.expiresAt <= now) store.delete(k);
    }
  }

  const existing = store.get(key);
  const recentTimestamps = existing ? existing.timestamps.filter((ts) => ts > windowStart) : [];

  if (recentTimestamps.length >= limit) {
    const oldest = recentTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recentTimestamps.push(now);
  store.set(key, { timestamps: recentTimestamps, expiresAt: now + windowMs });

  return {
    allowed: true,
    remaining: Math.max(0, limit - recentTimestamps.length),
    retryAfterSeconds: 0,
  };
}
