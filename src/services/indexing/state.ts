import { and, eq, inArray, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { documentChunks, documents } from "@/db/schema";

export type ChunkRow = {
  chunkIndex: number;
  content: string;
  charStart: number;
  charEnd: number;
  embedding: number[];
};

const INSERT_BATCH_SIZE = 100;

export async function claimIndexing(
  userId: string,
  documentId: string,
): Promise<boolean> {
  const [row] = await db
    .update(documents)
    .set({ indexStatus: "indexing", indexError: null })
    .where(
      and(
        eq(documents.id, documentId),
        eq(documents.userId, userId),
        eq(documents.status, "processed"),
        or(
          inArray(documents.indexStatus, ["pending", "failed"]),
          and(
            eq(documents.indexStatus, "indexing"),
            lt(documents.updatedAt, sql`now() - interval '10 minutes'`),
          ),
        ),
      ),
    )
    .returning({ id: documents.id });

  return Boolean(row);
}

export async function replaceChunks(
  userId: string,
  documentId: string,
  embeddingModel: string,
  rows: ChunkRow[],
) {
  await db.transaction(async (tx) => {
    await tx
      .delete(documentChunks)
      .where(
        and(
          eq(documentChunks.documentId, documentId),
          eq(documentChunks.userId, userId),
        ),
      );

    for (let index = 0; index < rows.length; index += INSERT_BATCH_SIZE) {
      await tx.insert(documentChunks).values(
        rows.slice(index, index + INSERT_BATCH_SIZE).map((row) => ({
          documentId,
          userId,
          embeddingModel,
          ...row,
        })),
      );
    }

    await tx
      .update(documents)
      .set({ indexStatus: "indexed", indexError: null, chunkCount: rows.length })
      .where(and(eq(documents.id, documentId), eq(documents.userId, userId)));
  });
}

export async function failIndexing(
  userId: string,
  documentId: string,
  message: string,
) {
  await db
    .update(documents)
    .set({ indexStatus: "failed", indexError: message })
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)));
}