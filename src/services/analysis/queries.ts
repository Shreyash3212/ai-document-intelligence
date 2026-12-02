import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documentAnalyses } from "@/db/schema";
import { analysisSchema, capAnalysis } from "./schema";

export async function getAnalysisForUser(userId: string, documentId: string) {
  const [row] = await db
    .select()
    .from(documentAnalyses)
    .where(
      and(
        eq(documentAnalyses.documentId, documentId),
        eq(documentAnalyses.userId, userId),
      ),
    )
    .limit(1);

  if (!row) return null;

  const parsed =
    row.result === null ? null : analysisSchema.safeParse(row.result);

  const isPartial =
    row.analyzedChars !== null &&
    row.totalChars !== null &&
    row.analyzedChars < row.totalChars;

  return {
    status: row.status,
    errorMessage: row.errorMessage,
    analysis: parsed?.success ? capAnalysis(parsed.data) : null,
    hasUnreadableResult: parsed !== null && !parsed.success,
    isPartial,
    analyzedChars: row.analyzedChars,
    totalChars: row.totalChars,
  };
}