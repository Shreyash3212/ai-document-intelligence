import "server-only";
import { AppError } from "@/lib/errors";
import { withRedis } from "@/services/redis/client";

const COUNT_SCRIPT = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("TTL", KEYS[1])
if ttl < 0 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

export type RateLimitPolicy = {
  name: string;
  limit: number;
  windowSeconds: number;
  message: string;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  degraded: boolean;
};

export class RateLimitError extends AppError {
  readonly retryAfterSeconds: number;

  constructor(message: string, retryAfterSeconds: number) {
    super(message, 429);
    this.name = "RateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function describeWait(seconds: number): string {
  if (seconds < 60) return "a few seconds";
  const minutes = Math.ceil(seconds / 60);
  return `about ${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export async function checkRateLimit(
  policy: RateLimitPolicy,
  identifier: string,
): Promise<RateLimitResult> {
  const key = `rl:${policy.name}:${identifier}`;
  const reply = await withRedis((redis) =>
    redis.eval(COUNT_SCRIPT, 1, key, policy.windowSeconds),
  );

  if (
    !Array.isArray(reply) ||
    typeof reply[0] !== "number" ||
    typeof reply[1] !== "number"
  ) {
    return {
      allowed: true,
      remaining: policy.limit,
      retryAfterSeconds: 0,
      degraded: true,
    };
  }

  const [current, ttl] = reply as [number, number];

  return {
    allowed: current <= policy.limit,
    remaining: Math.max(0, policy.limit - current),
    retryAfterSeconds: ttl,
    degraded: false,
  };
}

export async function enforceRateLimit(
  policy: RateLimitPolicy,
  identifier: string,
): Promise<RateLimitResult> {
  const result = await checkRateLimit(policy, identifier);

  if (!result.allowed) {
    throw new RateLimitError(
      `${policy.message} Try again in ${describeWait(result.retryAfterSeconds)}.`,
      result.retryAfterSeconds,
    );
  }

  return result;
}