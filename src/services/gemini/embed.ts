import "server-only";
import { EMBEDDING_DIMENSIONS } from "@/db/schema/document-chunks";
import { withTimeout } from "@/lib/async";
import { getGeminiClient } from "./client";
import { AiServiceError } from "./errors";
import { withRetries } from "./retry";

export const EMBEDDING_MODEL = "gemini-embedding-001";

const BATCH_SIZE = 16;
const REQUEST_TIMEOUT_MS = 60_000;

export type EmbeddingTask = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

async function embedBatch(texts: string[], task: EmbeddingTask): Promise<number[][]> {
  const response = await withTimeout(
    getGeminiClient().models.embedContent({
      model: EMBEDDING_MODEL,
      contents: texts,
      config: { taskType: task, outputDimensionality: EMBEDDING_DIMENSIONS },
    }),
    REQUEST_TIMEOUT_MS,
    new AiServiceError("timeout", "Embedding request timed out"),
  );

  const embeddings = response.embeddings ?? [];

  if (embeddings.length !== texts.length) {
    throw new AiServiceError(
      "invalid_output",
      `Expected ${texts.length} embeddings but received ${embeddings.length}`,
    );
  }

  return embeddings.map((embedding) => {
    const values = embedding.values;

    if (!values || values.length !== EMBEDDING_DIMENSIONS) {
      throw new AiServiceError(
        "invalid_output",
        `Unexpected embedding size: ${values?.length ?? 0}`,
      );
    }

    return values;
  });
}

export async function embedTexts(
  texts: string[],
  task: EmbeddingTask,
): Promise<number[][]> {
  const startedAt = performance.now();
  const results: number[][] = [];

  for (let index = 0; index < texts.length; index += BATCH_SIZE) {
    const batch = texts.slice(index, index + BATCH_SIZE);
    const vectors = await withRetries(() => embedBatch(batch, task), {
      label: `embedding:${task}`,
      model: EMBEDDING_MODEL,
    });
    results.push(...vectors);
  }

  console.info("Embeddings completed", {
    model: EMBEDDING_MODEL,
    task,
    texts: texts.length,
    durationMs: Math.round(performance.now() - startedAt),
  });

  return results;
}