import { env } from "@/config/env";
import { AppError } from "@/lib/errors";
import {
  getDocumentDetailForUser,
  getExtractedTextForUser,
} from "@/services/documents/queries";
import {
  getInputLimits,
  getTextModelLabel,
  runPrompt,
} from "@/services/ai";
import { qaPrompt, qaRagPrompt } from "@/services/gemini/prompts/qa";
import { searchChunks } from "@/services/indexing/search";
import { verifyEvidence } from "./evidence";
import { QUESTIONS_PER_HOUR } from "./limits";
import { countRecentQuestions, saveQuestionAndAnswer } from "./queries";
import type { QaResult } from "./schema";
import { enforceRateLimit } from "@/services/rate-limit";
import { RATE_LIMITS } from "@/services/rate-limit/policies";
import { embedQuestion } from "@/services/cache/query-embedding";

const MAX_ANSWER_CHARS = 4000;
const TOP_K = 6;

type AnswerContext = {
  result: QaResult;
  sourceText: string;
  promptVersion: string;
};

async function answerFromFullDocument(
  userId: string,
  documentId: string,
  question: string,
): Promise<AnswerContext> {
  const text = await getExtractedTextForUser(userId, documentId);

  if (!text) {
    throw new AppError("Extract this document's text before asking questions.", 409);
  }

  if (text.length > getInputLimits().fullQaChars) {
    throw new AppError(
      'This document is too long for full-document mode. Set QA_MODE to "rag".',
      422,
    );
  }

  const result = await runPrompt(qaPrompt, { documentText: text, question });

  return {
    result,
    sourceText: text,
    promptVersion: `${qaPrompt.id}@v${qaPrompt.version}`,
  };
}

async function answerFromRetrievedChunks(
  userId: string,
  documentId: string,
  question: string,
): Promise<AnswerContext> {
  const queryEmbedding = await embedQuestion(question);
  const hits = await searchChunks(userId, documentId, queryEmbedding, TOP_K);

  if (hits.length === 0) {
    throw new AppError("This document has no searchable content yet.", 409);
  }

  console.info("Retrieval completed", {
    documentId,
    hits: hits.length,
    topSimilarity: Number(hits[0].similarity.toFixed(3)),
    chunkIndexes: hits.map((hit) => hit.chunkIndex),
  });

  const excerpts = [...hits]
    .sort((a, b) => a.chunkIndex - b.chunkIndex)
    .map((hit) => hit.content);

  const result = await runPrompt(qaRagPrompt, { excerpts, question });

  return {
    result,
    sourceText: excerpts.join("\n\n"),
    promptVersion: `${qaRagPrompt.id}@v${qaRagPrompt.version}`,
  };
}

export async function askQuestion(
  userId: string,
  documentId: string,
  question: string,
) {
  const document = await getDocumentDetailForUser(userId, documentId);

  if (!document) {
    throw new AppError("Document not found.", 404);
  }

  if (document.status !== "processed") {
    throw new AppError("Extract this document's text before asking questions.", 409);
  }

  if (env.QA_MODE === "rag" && document.indexStatus !== "indexed") {
    throw new AppError("This document is not ready for questions yet.", 409);
  }

  await enforceRateLimit(RATE_LIMITS.questionBurst, userId);
  const hourly = await enforceRateLimit(RATE_LIMITS.questionHour, userId);

  if (hourly.degraded) {
    // Redis is unavailable: fall back to counting stored questions.
    const recentCount = await countRecentQuestions(userId);

    if (recentCount >= QUESTIONS_PER_HOUR) {
      throw new AppError(
        `You've reached the limit of ${QUESTIONS_PER_HOUR} questions per hour. Please try again later.`,
        429,
      );
    }
  }

  const { result, sourceText, promptVersion } =
    env.QA_MODE === "rag"
      ? await answerFromRetrievedChunks(userId, documentId, question)
      : await answerFromFullDocument(userId, documentId, question);

  const evidence = result.found ? verifyEvidence(sourceText, result.evidence) : [];
  const isVerified = !result.found || evidence.length > 0;

  return saveQuestionAndAnswer({
    userId,
    documentId,
    question,
    answer: result.answer.slice(0, MAX_ANSWER_CHARS),
    found: result.found,
    isVerified,
    evidence,
    model: getTextModelLabel(),
    promptVersion,
  });
}