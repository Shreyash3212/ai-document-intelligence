import { and, eq, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { documentAnalyses } from "@/db/schema";
import type { Analysis } from "./schema";

export async function claimAnalysis(
  userId: string,
  documentId: string,
): Promise<boolean> {
  const [inserted] = await db
    .insert(documentAnalyses)
    .values({ documentId, userId })
    .onConflictDoNothing({ target: documentAnalyses.documentId })
    .returning({ id: documentAnalyses.id });

  if (inserted) return true;

  const [reclaimed] = await db
    .update(documentAnalyses)
    .set({ status: "processing", errorMessage: null })
    .where(
      and(
        eq(documentAnalyses.documentId, documentId),
        eq(documentAnalyses.userId, userId),
        or(
          eq(documentAnalyses.status, "failed"),
          and(
            eq(documentAnalyses.status, "processing"),
            lt(documentAnalyses.updatedAt, sql`now() - interval '10 minutes'`),
          ),
        ),
      ),
    )
    .returning({ id: documentAnalyses.id });

  return Boolean(reclaimed);
}

export async function saveAnalysis(
  userId: string,
  documentId: string,
  data: {
    analysis: Analysis;
    model: string;
    promptVersion: string;
    chunkCount: number;
    analyzedChars: number;
    totalChars: number;
  },
) {
  await db
    .update(documentAnalyses)
    .set({
      status: "completed",
      errorMessage: null,
      result: data.analysis,
      model: data.model,
      promptVersion: data.promptVersion,
      chunkCount: data.chunkCount,
      analyzedChars: data.analyzedChars,
      totalChars: data.totalChars,
    })
    .where(
      and(
        eq(documentAnalyses.documentId, documentId),
        eq(documentAnalyses.userId, userId),
      ),
    );
}

export async function failAnalysis(
  userId: string,
  documentId: string,
  message: string,
) {
  await db
    .update(documentAnalyses)
    .set({ status: "failed", errorMessage: message })
    .where(
      and(
        eq(documentAnalyses.documentId, documentId),
        eq(documentAnalyses.userId, userId),
      ),
    );
}