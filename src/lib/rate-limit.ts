interface RateLimitBucket {
  timestamps: number[];
}

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 30;

const buckets = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  options?: { windowMs?: number; maxRequests?: number; now?: number }
): RateLimitResult {
  const windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
  const maxRequests = options?.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const now = options?.now ?? Date.now();
  const cutoff = now - windowMs;

  const existing = buckets.get(key) ?? { timestamps: [] };
  const recent = existing.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    buckets.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent });

  // Prevent unbounded growth in long-running instances
  if (buckets.size > 1000) {
    for (const [bucketKey, bucket] of buckets.entries()) {
      if (bucket.timestamps.every((ts) => ts <= cutoff)) {
        buckets.delete(bucketKey);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitForTests(): void {
  buckets.clear();
}
