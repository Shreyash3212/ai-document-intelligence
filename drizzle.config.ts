import { readFileSync } from "node:fs";
import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

loadEnvConfig(process.cwd());

const caFile = process.env.DB_SSL_CA_FILE;
const ssl = caFile
  ? { ca: readFileSync(caFile, "utf8"), rejectUnauthorized: true }
  : undefined;

function credentials() {
  if (process.env.DB_HOST) {
    return {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT ?? 5432),
      user: process.env.DB_USER ?? "",
      password: process.env.DB_PASSWORD ?? "",
      database: process.env.DB_NAME ?? "",
      ssl,
    };
  }

  return { url: process.env.DATABASE_URL! };
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: credentials(),
});