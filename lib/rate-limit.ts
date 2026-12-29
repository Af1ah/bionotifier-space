import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  provider: "upstash" | "memory";
}

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS = 5;

const memoryBuckets = new Map<string, number[]>();
let lastCleanupAt = 0;

let upstashLimiter: Ratelimit | null = null;

function getUpstashLimiter(): Ratelimit | null {
  if (upstashLimiter) return upstashLimiter;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const redis = new Redis({ url, token });
  upstashLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(MAX_REQUESTS, "10 m"),
    analytics: false,
    prefix: "bionotifier-space:public-book",
  });
  return upstashLimiter;
}

/**
 * Protects public endpoints (e.g. POST /api/bookings/public) by IP + phone.
 * Uses Upstash Redis when configured; falls back to an in-memory Map locally.
 */
export async function checkPublicBookingRateLimit(key: string): Promise<RateLimitResult> {
  const limiter = getUpstashLimiter();
  if (limiter) {
    const res = await limiter.limit(key);
    return {
      allowed: res.success,
      remaining: res.remaining,
      resetAt: res.reset,
      provider: "upstash",
    };
  }

  const now = Date.now();
  const windowStart = now - WINDOW_MS;
  if (now - lastCleanupAt >= WINDOW_MS) {
    for (const [bucket, timestamps] of memoryBuckets) {
      if (timestamps.at(-1)! <= windowStart) memoryBuckets.delete(bucket);
    }
    lastCleanupAt = now;
  }

  const history = (memoryBuckets.get(key) ?? []).filter((ts) => ts > windowStart);

  if (history.length >= MAX_REQUESTS) {
    memoryBuckets.set(key, history);
    return {
      allowed: false,
      remaining: 0,
      resetAt: history[0] + WINDOW_MS,
      provider: "memory",
    };
  }

  history.push(now);
  memoryBuckets.set(key, history);

  return {
    allowed: true,
    remaining: Math.max(0, MAX_REQUESTS - history.length),
    resetAt: now + WINDOW_MS,
    provider: "memory",
  };
}
