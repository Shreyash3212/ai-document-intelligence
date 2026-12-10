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

const SAFE_ROLE_NAME = /^[a-z_][a-z0-9_]{0,62}$/;

// Creates (or refreshes) the database user that the running app connects as.
// It can read and write rows. It cannot change the schema, drop or truncate
// tables, or create roles. Safe to run on every deploy.
async function ensureAppRole(client) {
  const appUser = value("APP_DB_USER") ?? "docintel_app";

  if (!SAFE_ROLE_NAME.test(appUser)) {
    throw new Error(
      "APP_DB_USER may only contain lowercase letters, digits and underscores.",
    );
  }

  const { rows } = await client.query("SELECT current_database() AS name");
  const role = client.escapeIdentifier(appUser);
  const database = client.escapeIdentifier(rows[0].name);

  const statements = [
    // A new role is created with no superuser, createdb, createrole or replication rights.
    `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ${client.escapeLiteral(appUser)}) THEN CREATE ROLE ${role} LOGIN; END IF; END $$`,
    // RDS only: allows logging in with a short-lived IAM token instead of a password.
    `DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rds_iam') THEN GRANT rds_iam TO ${role}; END IF; END $$`,
    `GRANT CONNECT ON DATABASE ${database} TO ${role}`,
    `GRANT USAGE ON SCHEMA public TO ${role}`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${role}`,
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${role}`,
    // Tables created by future migrations get the same rights automatically.
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${role}`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${role}`,
  ];

  // Local development only. On RDS the role has no password and uses IAM tokens.
  const password = value("APP_DB_PASSWORD");
  if (password) {
    statements.push(
      `ALTER ROLE ${role} PASSWORD ${client.escapeLiteral(password)}`,
    );
  }

  for (const statement of statements) {
    await client.query(statement);
  }

  console.log(`[✓] application role "${appUser}" is ready (row access only)`);
}

const pool = new pg.Pool({
  ...connectionConfig(),
  max: 1,
  connectionTimeoutMillis: 10_000,
});

try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("[✓] migrations applied successfully!");

  const client = await pool.connect();
  try {
    await ensureAppRole(client);
  } finally {
    client.release();
  }
} catch (error) {
  console.error("Migration failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}