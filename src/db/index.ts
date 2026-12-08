import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import { env } from "../config/env";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pgPool?: Pool };

function buildPoolConfig(): PoolConfig {
  const ssl = env.DB_SSL_CA_FILE
    ? { ca: readFileSync(env.DB_SSL_CA_FILE, "utf8"), rejectUnauthorized: true }
    : undefined;

  const common = { ssl, connectionTimeoutMillis: 10_000 };

  if (env.DB_HOST) {
    return {
      host: env.DB_HOST,
      port: env.DB_PORT,
      database: env.DB_NAME,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      ...common,
    };
  }

  return { connectionString: env.DATABASE_URL, ...common };
}

function createPool(): Pool {
  const pool = new Pool(buildPoolConfig());

  // An idle connection can be dropped by the server (restart, failover).
  // Without a listener, that error would crash the whole process.
  pool.on("error", (error) => {
    console.error("Postgres pool error", { message: error.message });
  });

  return pool;
}

const pool = globalForDb.pgPool ?? createPool();

if (env.NODE_ENV !== "production") {
  globalForDb.pgPool = pool;
}

export const db = drizzle({ client: pool, schema });