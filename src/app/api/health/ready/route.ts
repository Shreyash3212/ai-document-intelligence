import { sql } from "drizzle-orm";
import { db } from "@/db";
import { env } from "@/config/env";
import { withTimeout } from "@/lib/async";
import { pingRedis } from "@/services/redis/client";

export async function GET() {
  const database = await withTimeout(
    db.execute(sql`select 1`),
    2_000,
    new Error("Database check timed out"),
  )
    .then(() => "ok" as const)
    .catch((error) => {
      console.error("Readiness: database check failed", error);
      return "down" as const;
    });

  const redis = env.REDIS_URL
    ? (await pingRedis())
      ? ("ok" as const)
      : ("down" as const)
    : ("disabled" as const);

  const status =
    database === "down" ? "unavailable" : redis === "down" ? "degraded" : "ok";

  return Response.json(
    { status, checks: { database, redis } },
    { status: database === "down" ? 503 : 200 },
  );
}