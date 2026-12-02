import { and, cosineDistance, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { documentChunks } from "@/db/schema";

export async function searchChunks(
  userId: string,
  documentId: string,
  queryEmbedding: number[],
  limit: number,
) {
  const distance = cosineDistance(documentChunks.embedding, queryEmbedding);

  return db
    .select({
      chunkIndex: documentChunks.chunkIndex,
      content: documentChunks.content,
      similarity: sql<number>`1 - (${distance})`,
    })
    .from(documentChunks)
    .where(
      and(
        eq(documentChunks.documentId, documentId),
        eq(documentChunks.userId, userId),
      ),
    )
    .orderBy(distance)
    .limit(limit);
}