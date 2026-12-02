import "server-only";
import { z } from "zod";
import { env } from "@/config/env";
import { withTimeout } from "@/lib/async";
import { getGeminiClient } from "./client";
import { AiServiceError } from "./errors";
import type { PromptDefinition } from "./prompts/types";
import { withRetries } from "./retry";

const REQUEST_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_INPUT_CHARS = 200_000;

type GenerateOptions<S extends z.ZodType> = {
  promptId: string;
  system: string;
  prompt: string;
  schema: S;
  temperature?: number;
  maxInputChars?: number;
};

async function requestOnce<S extends z.ZodType>(
  options: GenerateOptions<S>,
  jsonSchema: unknown,
): Promise<{ data: z.output<S>; totalTokens: number | undefined }> {
  const response = await withTimeout(
    getGeminiClient().models.generateContent({
      model: env.GEMINI_MODEL,
      contents: options.prompt,
      config: {
        systemInstruction: options.system,
        temperature: options.temperature ?? 0.2,
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchema,
      },
    }),
    REQUEST_TIMEOUT_MS,
    new AiServiceError("timeout", "Gemini request timed out"),
  );

  const text = response.text;
  if (!text) {
    throw new AiServiceError("invalid_output", "Empty response from model");
  }

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    throw new AiServiceError("invalid_output", "Response was not valid JSON", { cause });
  }

  const parsed = options.schema.safeParse(json);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}:${issue.code}`)
      .join(", ");
    throw new AiServiceError("invalid_output", `Schema validation failed: ${issues}`);
  }

  return { data: parsed.data, totalTokens: response.usageMetadata?.totalTokenCount };
}

export async function generateStructured<S extends z.ZodType>(
  options: GenerateOptions<S>,
): Promise<z.output<S>> {
  const maxChars = options.maxInputChars ?? DEFAULT_MAX_INPUT_CHARS;

  if (options.system.length + options.prompt.length > maxChars) {
    throw new AiServiceError("input_too_large", `Input exceeds ${maxChars} characters`);
  }

  const jsonSchema = z.toJSONSchema(options.schema);
  const startedAt = performance.now();

  const { data, totalTokens } = await withRetries(
    () => requestOnce(options, jsonSchema),
    { label: options.promptId, model: env.GEMINI_MODEL },
  );

  console.info("Gemini request completed", {
    promptId: options.promptId,
    model: env.GEMINI_MODEL,
    durationMs: Math.round(performance.now() - startedAt),
    totalTokens,
  });

  return data;
}

export function runPrompt<S extends z.ZodType, I>(
  definition: PromptDefinition<S, I>,
  input: I,
): Promise<z.output<S>> {
  return generateStructured({
    promptId: `${definition.id}@v${definition.version}`,
    system: definition.system,
    prompt: definition.buildPrompt(input),
    schema: definition.schema,
  });
}