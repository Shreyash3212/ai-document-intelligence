import "server-only";
import { createHash } from "node:crypto";
import { EMBEDDING_DIMENSIONS } from "@/db/schema/document-chunks";
import { EMBEDDING_MODEL, embedTexts } from "@/services/ai";
import { withRedis } from "@/services/redis/client";

const TTL_SECONDS = 24 * 60 * 60;

function parseVector(raw: string): number[] | null {
  try {
    const value: unknown = JSON.parse(raw);

    if (
      Array.isArray(value) &&
      value.length === EMBEDDING_DIMENSIONS &&
      value.every((item) => typeof item === "number")
    ) {
      return value;
    }
  } catch {
    // Fall through: a corrupt entry is treated as a miss.
  }

  return null;
}

export async function embedQuestion(question: string): Promise<number[]> {
  const normalized = question.trim().replace(/\s+/g, " ");
  const digest = createHash("sha256").update(normalized).digest("hex");
  const key = `emb:v1:${EMBEDDING_MODEL}:${EMBEDDING_DIMENSIONS}:${digest}`;

  const startedAt = performance.now();
  const cached = await withRedis((redis) => redis.get(key));
  const vector = cached ? parseVector(cached) : null;

  if (vector) {
    console.info("Embedding cache hit", {
      lookupMs: Math.round(performance.now() - startedAt),
    });
    return vector;
  }

  const [fresh] = await embedTexts([normalized], "RETRIEVAL_QUERY");

  console.info("Embedding cache miss");
  await withRedis((redis) =>
    redis.set(key, JSON.stringify(fresh), "EX", TTL_SECONDS),
  );

  return fresh;
}