import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    APP_URL: z.string().url().default("http://localhost:3000"),
    DATABASE_URL: z.string().url(),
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

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return parsed.data;
}

export const env = loadEnv();