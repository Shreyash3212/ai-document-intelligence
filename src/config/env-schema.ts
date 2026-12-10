import { z } from "zod";

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    APP_URL: z.string().url().default("http://localhost:3000"),

    DATABASE_URL: z.string().url().optional(),
    DB_AUTH: z.enum(["password", "iam"]).default("password"),
    DB_HOST: z.string().optional(),
    DB_PORT: z.coerce.number().int().positive().default(5432),
    DB_NAME: z.string().optional(),
    DB_USER: z.string().optional(),
    DB_PASSWORD: z.string().optional(),
    DB_SSL_CA_FILE: z.string().optional(),

    BETTER_AUTH_SECRET: z.string().min(32),
    STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
    AWS_REGION: z.string().optional(),
    AWS_S3_BUCKET: z.string().optional(),
    GEMINI_API_KEY: z.string().min(1),
    GEMINI_MODEL: z.string().min(1),
    QA_MODE: z.enum(["rag", "full"]).default("rag"),
    LLM_PROVIDER: z.enum(["gemini", "groq"]).default("gemini"),
    GROQ_API_KEY: z.string().optional(),
    GROQ_MODEL: z.string().optional(),
    REDIS_URL: z.string().url().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.DB_AUTH === "iam") {
      // IAM login has no password, needs TLS, and needs the region to sign the token.
      for (const key of [
        "DB_HOST",
        "DB_NAME",
        "DB_USER",
        "AWS_REGION",
        "DB_SSL_CA_FILE",
      ] as const) {
        if (!value[key]) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} is required when DB_AUTH is "iam"`,
          });
        }
      }
    } else {
      const hasUrl = Boolean(value.DATABASE_URL);
      const hasParts = Boolean(
        value.DB_HOST && value.DB_NAME && value.DB_USER && value.DB_PASSWORD,
      );

      if (!hasUrl && !hasParts) {
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message:
            "Set DATABASE_URL, or set DB_HOST, DB_NAME, DB_USER and DB_PASSWORD",
        });
      }
    }

    if (value.STORAGE_PROVIDER === "s3") {
      for (const key of ["AWS_REGION", "AWS_S3_BUCKET"] as const) {
        if (!value[key]) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} is required when STORAGE_PROVIDER is "s3"`,
          });
        }
      }
    }

    if (value.LLM_PROVIDER === "groq") {
      for (const key of ["GROQ_API_KEY", "GROQ_MODEL"] as const) {
        if (!value[key]) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} is required when LLM_PROVIDER is "groq"`,
          });
        }
      }
    }
  });

function withoutEmptyValues(source: Record<string, string | undefined>) {
  return Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== ""),
  );
}

export function parseEnv(source: Record<string, string | undefined>) {
  const parsed = envSchema.safeParse(withoutEmptyValues(source));

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return parsed.data;
}