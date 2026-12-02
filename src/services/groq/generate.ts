import "server-only";
import { z } from "zod";
import { env } from "@/config/env";
import { AiServiceError } from "@/services/gemini/errors";
import type { PromptDefinition } from "@/services/gemini/prompts/types";
import { withRetries } from "@/services/gemini/retry";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_REQUEST_CHARS = 100_000;

class GroqHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GroqHttpError";
    this.status = status;
  }
}

const chatResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.string().nullable() }),
        finish_reason: z.string().nullable().optional(),
      }),
    )
    .min(1),
  usage: z.object({ total_tokens: z.number() }).optional(),
});

type RequestOptions<S extends z.ZodType> = {
  apiKey: string;
  model: string;
  schemaName: string;
  system: string;
  prompt: string;
  schema: S;
  jsonSchema: unknown;
};

function stripCodeFence(content: string): string {
  const match = content.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return match ? match[1] : content;
}

async function readErrorInfo(
  response: Response,
): Promise<{ code: string | undefined; detail: string }> {
  const raw = await response.text().catch(() => "");

  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: unknown; code?: unknown; type?: unknown };
    };
    const message =
      typeof parsed.error?.message === "string" ? parsed.error.message : "";
    const code =
      typeof parsed.error?.code === "string"
        ? parsed.error.code
        : typeof parsed.error?.type === "string"
          ? parsed.error.type
          : undefined;

    return { code, detail: `${code ?? "error"}: ${message}`.slice(0, 300) };
  } catch {
    return { code: undefined, detail: `HTTP ${response.status}` };
  }
}

async function requestOnce<S extends z.ZodType>(
  options: RequestOptions<S>,
): Promise<{ data: z.output<S>; totalTokens: number | undefined }> {
  const systemWithSchema = `${options.system}\n\nRespond with a single JSON object that matches this JSON Schema exactly. Output JSON only, with no extra text.\n${JSON.stringify(options.jsonSchema)}`;

  let response: Response;
  try {
    response = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: options.model,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemWithSchema },
          { role: "user", content: options.prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: options.schemaName,
            strict: false,
            schema: options.jsonSchema,
          },
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new AiServiceError("timeout", "Groq request timed out", {
        cause: error,
      });
    }
    throw error;
  }

  if (!response.ok) {
    const { code, detail } = await readErrorInfo(response);

    if (response.status === 400 && code === "json_validate_failed") {
      throw new AiServiceError("invalid_output", detail, {
        upstreamStatus: 400,
      });
    }

    if (response.status === 413) {
      throw new AiServiceError("input_too_large", detail, {
        upstreamStatus: 413,
      });
    }

    throw new GroqHttpError(response.status, detail);
  }

  const body = chatResponseSchema.safeParse(
    await response.json().catch(() => null),
  );
  if (!body.success) {
    throw new AiServiceError("invalid_output", "Unexpected response shape from Groq");
  }

  const content = body.data.choices[0].message.content;
  if (!content) {
    throw new AiServiceError("invalid_output", "Empty response from model");
  }

  let json: unknown;
  try {
    json = JSON.parse(stripCodeFence(content));
  } catch (cause) {
    throw new AiServiceError("invalid_output", "Response was not valid JSON", {
      cause,
    });
  }

  const parsed = options.schema.safeParse(json);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}:${issue.code}`)
      .join(", ");
    throw new AiServiceError("invalid_output", `Schema validation failed: ${issues}`);
  }

  return { data: parsed.data, totalTokens: body.data.usage?.total_tokens };
}

export async function runGroqPrompt<S extends z.ZodType, I>(
  definition: PromptDefinition<S, I>,
  input: I,
): Promise<z.output<S>> {
  const apiKey = env.GROQ_API_KEY;
  const model = env.GROQ_MODEL;

  if (!apiKey || !model) {
    throw new AiServiceError(
      "misconfigured",
      "GROQ_API_KEY and GROQ_MODEL must be set when LLM_PROVIDER is groq",
    );
  }

  const system = definition.system;
  const prompt = definition.buildPrompt(input);

  if (system.length + prompt.length > MAX_REQUEST_CHARS) {
    throw new AiServiceError(
      "input_too_large",
      `Input exceeds ${MAX_REQUEST_CHARS} characters`,
    );
  }

  const promptId = `${definition.id}@v${definition.version}`;
  const jsonSchema = z.toJSONSchema(definition.schema);
  const startedAt = performance.now();

  const { data, totalTokens } = await withRetries(
    () =>
      requestOnce({
        apiKey,
        model,
        schemaName: definition.id.replaceAll("-", "_"),
        system,
        prompt,
        schema: definition.schema,
        jsonSchema,
      }),
    { label: `groq:${promptId}`, model },
  );

  console.info("Groq request completed", {
    promptId,
    model,
    durationMs: Math.round(performance.now() - startedAt),
    totalTokens,
  });

  return data;
}