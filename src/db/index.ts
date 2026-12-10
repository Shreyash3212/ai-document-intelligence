import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import { env } from "../config/env";
import { createIamPasswordProvider } from "./iam-auth";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pgPool?: Pool };

function buildPoolConfig(): PoolConfig {
  const ssl = env.DB_SSL_CA_FILE
    ? { ca: readFileSync(env.DB_SSL_CA_FILE, "utf8"), rejectUnauthorized: true }
    : undefined;

  const common = { ssl, connectionTimeoutMillis: 10_000 };

  if (env.DB_AUTH === "iam") {
    const { DB_HOST: host, DB_USER: user, AWS_REGION: region } = env;

    // The environment schema already guarantees these; this narrows the types.
    if (!host || !user || !region) {
      throw new Error("DB_AUTH=iam needs DB_HOST, DB_USER and AWS_REGION");
    }

    return {
      host,
      port: env.DB_PORT,
      database: env.DB_NAME,
      user,
      // node-postgres calls this for every new connection.
      password: createIamPasswordProvider({
        hostname: host,
        port: env.DB_PORT,
        username: user,
        region,
      }),
      ...common,
    };
  }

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