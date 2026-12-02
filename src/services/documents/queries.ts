import { and, count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";

export type DocumentSummary = Pick<
  typeof documents.$inferSelect,
  | "id"
  | "originalName"
  | "fileType"
  | "sizeBytes"
  | "status"
  | "errorMessage"
  | "createdAt"
>;

export async function listDocumentsForUser(
  userId: string,
  limit = 50,
): Promise<DocumentSummary[]> {
  return db
    .select({
      id: documents.id,
      originalName: documents.originalName,
      fileType: documents.fileType,
      sizeBytes: documents.sizeBytes,
      status: documents.status,
      errorMessage: documents.errorMessage,
      createdAt: documents.createdAt,
    })
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(desc(documents.createdAt))
    .limit(limit);
}

export async function getDocumentStats(userId: string) {
  const rows = await db
    .select({ status: documents.status, total: count() })
    .from(documents)
    .where(eq(documents.userId, userId))
    .groupBy(documents.status);

  const stats = { total: 0, uploaded: 0, processing: 0, processed: 0, failed: 0 };

  for (const row of rows) {
    stats[row.status] = row.total;
    stats.total += row.total;
  }

  return stats;
}

export async function getDocumentForUser(userId: string, documentId: string) {
  const [document] = await db
    .select({
      originalName: documents.originalName,
      fileType: documents.fileType,
      storageKey: documents.storageKey,
    })
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
    .limit(1);

  return document ?? null;
}

export async function getExtractedTextForUser(
  userId: string,
  documentId: string,
) {
  const [row] = await db
    .select({ text: documents.extractedText })
    .from(documents)
    .where(
      and(
        eq(documents.id, documentId),
        eq(documents.userId, userId),
        eq(documents.status, "processed"),
      ),
    )
    .limit(1);

  return row?.text ?? null;
}

export async function getDocumentDetailForUser(
  userId: string,
  documentId: string,
) {
  const [document] = await db
    .select({
      id: documents.id,
      originalName: documents.originalName,
      fileType: documents.fileType,
      sizeBytes: documents.sizeBytes,
      status: documents.status,
      errorMessage: documents.errorMessage,
      pageCount: documents.pageCount,
      charCount: documents.charCount,
      indexStatus: documents.indexStatus,
      indexError: documents.indexError,
      chunkCount: documents.chunkCount,
      createdAt: documents.createdAt,
    })
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
    .limit(1);

  return document ?? null;
}