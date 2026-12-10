import { describe, expect, it } from "vitest";
import { parseEnv } from "./env-schema";

const base = {
  BETTER_AUTH_SECRET: "x".repeat(32),
  GEMINI_API_KEY: "key",
  GEMINI_MODEL: "model",
};

const withUrl = {
  ...base,
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
};

const iam = {
  ...base,
  DB_AUTH: "iam",
  DB_HOST: "db.example.rds.amazonaws.com",
  DB_NAME: "docintel",
  DB_USER: "docintel_app",
  AWS_REGION: "ap-south-1",
  DB_SSL_CA_FILE: "/app/certs/rds-ca-bundle.pem",
};

describe("parseEnv: database settings", () => {
  it("accepts a DATABASE_URL and defaults to password mode and port 5432", () => {
    const env = parseEnv(withUrl);
    expect(env.DB_AUTH).toBe("password");
    expect(env.DB_PORT).toBe(5432);
  });

  it("accepts separate DB_* settings with a password", () => {
    expect(() =>
      parseEnv({
        ...base,
        DB_HOST: "localhost",
        DB_NAME: "docintel",
        DB_USER: "docintel_app",
        DB_PASSWORD: "secret",
      }),
    ).not.toThrow();
  });

  it("rejects a missing database configuration", () => {
    expect(() => parseEnv(base)).toThrow(/DATABASE_URL/);
  });

  it("treats empty values as unset", () => {
    const env = parseEnv({
      ...withUrl,
      DB_HOST: "",
      DB_USER: "",
      DB_PASSWORD: "",
    });
    expect(env.DB_HOST).toBeUndefined();
  });
});

describe("parseEnv: IAM database login", () => {
  it("accepts IAM mode without a password or a DATABASE_URL", () => {
    expect(() => parseEnv(iam)).not.toThrow();
  });

  it("requires the region, because the token is signed for it", () => {
    const { AWS_REGION, ...withoutRegion } = iam;
    void AWS_REGION;
    expect(() => parseEnv(withoutRegion)).toThrow(/AWS_REGION/);
  });

  it("requires the CA file, so the connection is always verified TLS", () => {
    const { DB_SSL_CA_FILE, ...withoutCa } = iam;
    void DB_SSL_CA_FILE;
    expect(() => parseEnv(withoutCa)).toThrow(/DB_SSL_CA_FILE/);
  });

  it("requires the host, database name and user", () => {
    expect(() => parseEnv({ ...iam, DB_HOST: "" })).toThrow(/DB_HOST/);
    expect(() => parseEnv({ ...iam, DB_USER: "" })).toThrow(/DB_USER/);
    expect(() => parseEnv({ ...iam, DB_NAME: "" })).toThrow(/DB_NAME/);
  });
});

describe("parseEnv: other providers", () => {
  it("requires a bucket and region for S3 storage", () => {
    expect(() => parseEnv({ ...withUrl, STORAGE_PROVIDER: "s3" })).toThrow(
      /AWS_S3_BUCKET/,
    );
  });

  it("requires a key and model for Groq", () => {
    expect(() => parseEnv({ ...withUrl, LLM_PROVIDER: "groq" })).toThrow(
      /GROQ_API_KEY/,
    );
  });
});