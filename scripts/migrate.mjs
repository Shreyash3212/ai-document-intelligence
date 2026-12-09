import { readFileSync } from "node:fs";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

// Empty values count as unset, the same rule as the application's env validation.
const value = (name) => process.env[name] || undefined;

function connectionConfig() {
  const caFile = value("DB_SSL_CA_FILE");
  const ssl = caFile
    ? { ca: readFileSync(caFile, "utf8"), rejectUnauthorized: true }
    : undefined;

  const connectionString = value("DATABASE_URL");
  if (connectionString) {
    return { connectionString, ssl };
  }

  const host = value("DB_HOST");
  const database = value("DB_NAME");
  const user = value("DB_USER");
  const password = value("DB_PASSWORD");

  if (!host || !database || !user || !password) {
    throw new Error(
      "Set DATABASE_URL, or set DB_HOST, DB_NAME, DB_USER and DB_PASSWORD.",
    );
  }

  return {
    host,
    port: Number(value("DB_PORT") ?? 5432),
    database,
    user,
    password,
    ssl,
  };
}

const pool = new pg.Pool({
  ...connectionConfig(),
  max: 1,
  connectionTimeoutMillis: 10_000,
});

try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("[✓] migrations applied successfully!");
} catch (error) {
  console.error("Migration failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}