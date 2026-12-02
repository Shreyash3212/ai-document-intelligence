import { and, eq, inArray, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";

export async function claimDocumentForProcessing(
  userId: string,
  documentId: string,
) {
  const [row] = await db
    .update(documents)
    .set({ status: "processing", errorMessage: null })
    .where(
      and(
        eq(documents.id, documentId),
        eq(documents.userId, userId),
        or(
          inArray(documents.status, ["uploaded", "failed"]),
          and(
            eq(documents.status, "processing"),
            lt(documents.updatedAt, sql`now() - interval '5 minutes'`),
          ),
        ),
      ),
    )
    .returning({
      storageKey: documents.storageKey,
      fileType: documents.fileType,
    });

  return row ?? null;
}

export async function saveExtraction(
  userId: string,
  documentId: string,
  result: { text: string; pageCount: number | null },
) {
  await db
    .update(documents)
    .set({
      status: "processed",
      errorMessage: null,
      extractedText: result.text,
      charCount: result.text.length,
      pageCount: result.pageCount,
    })
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)));
}

export async function markDocumentFailed(
  userId: string,
  documentId: string,
  message: string,
) {
  await db
    .update(documents)
    .set({ status: "failed", errorMessage: message })
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)));
}