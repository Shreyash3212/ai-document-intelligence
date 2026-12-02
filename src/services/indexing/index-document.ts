import { AppError } from "@/lib/errors";
import {
  getDocumentDetailForUser,
  getExtractedTextForUser,
} from "@/services/documents/queries";
import { AiServiceError, EMBEDDING_MODEL, embedTexts } from "@/services/ai";
import { splitIntoChunks } from "./chunking";
import { claimIndexing, failIndexing, replaceChunks } from "./state";

export async function prepareIndexing(
  userId: string,
  documentId: string,
): Promise<() => Promise<void>> {
  const claimed = await claimIndexing(userId, documentId);

  if (!claimed) {
    const existing = await getDocumentDetailForUser(userId, documentId);

    if (!existing) {
      throw new AppError("Document not found.", 404);
    }

    if (existing.status !== "processed") {
      throw new AppError(
        "Extract this document's text before preparing it for questions.",
        409,
      );
    }

    throw new AppError(
      "This document is already prepared or is being prepared.",
      409,
    );
  }

  return async () => {
    const startedAt = performance.now();

    try {
      const text = await getExtractedTextForUser(userId, documentId);
      if (!text) {
        throw new Error("Extracted text is missing");
      }

      const chunks = splitIntoChunks(text);
      const embeddings = await embedTexts(
        chunks.map((chunk) => chunk.content),
        "RETRIEVAL_DOCUMENT",
      );

      await replaceChunks(
        userId,
        documentId,
        EMBEDDING_MODEL,
        chunks.map((chunk, index) => ({
          chunkIndex: index,
          content: chunk.content,
          charStart: chunk.start,
          charEnd: chunk.end,
          embedding: embeddings[index],
        })),
      );

      console.info("Document indexing completed", {
        documentId,
        chunkCount: chunks.length,
        totalChars: text.length,
        durationMs: Math.round(performance.now() - startedAt),
      });
    } catch (error) {
      const message =
        error instanceof AppError
          ? error.message
          : "Preparing this document failed. Please try again.";

      console.error("Document indexing failed", {
        documentId,
        error:
          error instanceof AiServiceError
            ? { code: error.code, detail: error.detail.slice(0, 200) }
            : error,
      });

      await failIndexing(userId, documentId, message).catch((saveError) => {
        console.error("Could not record indexing failure", { documentId, saveError });
      });
    }
  };
}