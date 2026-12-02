import "server-only";
import { sleep } from "@/lib/async";
import { AiServiceError, toAiServiceError } from "./errors";

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 1_000;

export async function withRetries<T>(
  operation: () => Promise<T>,
  context: { label: string; model: string },
): Promise<T> {
  let lastError: AiServiceError | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const startedAt = performance.now();

    try {
      return await operation();
    } catch (error) {
      const aiError = toAiServiceError(error);
      lastError = aiError;

      console.warn("AI request failed", {
        label: context.label,
        model: context.model,
        attempt,
        code: aiError.code,
        upstreamStatus: aiError.upstreamStatus,
        detail: aiError.detail.slice(0, 200),
        durationMs: Math.round(performance.now() - startedAt),
      });

      if (!aiError.retryable || attempt === MAX_ATTEMPTS) break;

      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1) + Math.random() * 250);
    }
  }

  throw lastError ?? new AiServiceError("unknown", "No attempts were made");
}