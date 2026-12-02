import "server-only";
import Redis from "ioredis";
import { env } from "@/config/env";
import { withTimeout } from "@/lib/async";

const COMMAND_TIMEOUT_MS = 1_000;
const ERROR_LOG_INTERVAL_MS = 30_000;

const globalForRedis = globalThis as unknown as {
  redisClient?: Redis;
  redisLastErrorLog?: number;
};

function logFailure(error: unknown) {
  const now = Date.now();

  if (now - (globalForRedis.redisLastErrorLog ?? 0) < ERROR_LOG_INTERVAL_MS) {
    return;
  }

  globalForRedis.redisLastErrorLog = now;
  console.error("Redis unavailable", {
    error: error instanceof Error ? error.message : String(error),
  });
}

function createClient(url: string): Redis {
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 2_000,
  });

  client.on("error", logFailure);

  return client;
}

export function getRedis(): Redis | null {
  if (!env.REDIS_URL) return null;

  globalForRedis.redisClient ??= createClient(env.REDIS_URL);
  return globalForRedis.redisClient;
}

export async function withRedis<T>(
  operation: (redis: Redis) => Promise<T>,
): Promise<T | null> {
  const redis = getRedis();
  if (!redis) return null;

  try {
    return await withTimeout(
      operation(redis),
      COMMAND_TIMEOUT_MS,
      new Error("Redis command timed out"),
    );
  } catch (error) {
    logFailure(error);
    return null;
  }
}

export async function pingRedis(): Promise<boolean> {
  return (await withRedis((redis) => redis.ping())) === "PONG";
}