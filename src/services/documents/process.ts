import { AppError } from "@/lib/errors";
import { getStorage } from "@/services/storage";
import { extractDocumentText } from "./extraction";
import { ExtractionError } from "./extraction/types";
import { getDocumentForUser } from "./queries";
import {
  claimDocumentForProcessing,
  markDocumentFailed,
  saveExtraction,
} from "./state";

export async function processDocument(userId: string, documentId: string) {
  const claimed = await claimDocumentForProcessing(userId, documentId);

  if (!claimed) {
    const existing = await getDocumentForUser(userId, documentId);

    if (!existing) {
      throw new AppError("Document not found.", 404);
    }

    throw new AppError(
      "This document has already been processed or is being processed.",
      409,
    );
  }

  try {
    const data = await getStorage().get(claimed.storageKey);
    const result = await extractDocumentText(data, claimed.fileType);

    await saveExtraction(userId, documentId, result);

    return {
      id: documentId,
      status: "processed" as const,
      charCount: result.text.length,
      pageCount: result.pageCount,
    };
  } catch (error) {
    const isExpected = error instanceof ExtractionError;

    console.error("Document processing failed", {
      documentId,
      error: isExpected ? (error.cause ?? error.message) : error,
    });

    const message = isExpected
      ? error.message
      : "Processing failed. Please try again.";

    await markDocumentFailed(userId, documentId, message);
    throw new AppError(message, isExpected ? 422 : 500);
  }
}