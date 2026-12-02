import { and, count, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { answers, questions } from "@/db/schema";

export type ConversationItem = {
  id: string;
  question: string;
  answer: string;
  found: boolean;
  isVerified: boolean;
  evidence: string[];
  createdAt: Date;
};

export async function countRecentQuestions(userId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(questions)
    .where(
      and(
        eq(questions.userId, userId),
        gt(questions.createdAt, sql`now() - interval '1 hour'`),
      ),
    );

  return row?.total ?? 0;
}

export async function saveQuestionAndAnswer(data: {
  userId: string;
  documentId: string;
  question: string;
  answer: string;
  found: boolean;
  isVerified: boolean;
  evidence: string[];
  model: string;
  promptVersion: string;
}): Promise<ConversationItem> {
  return db.transaction(async (tx) => {
    const [question] = await tx
      .insert(questions)
      .values({
        documentId: data.documentId,
        userId: data.userId,
        text: data.question,
      })
      .returning({ id: questions.id, createdAt: questions.createdAt });

    await tx.insert(answers).values({
      questionId: question.id,
      text: data.answer,
      found: data.found,
      isVerified: data.isVerified,
      evidence: data.evidence,
      model: data.model,
      promptVersion: data.promptVersion,
    });

    return {
      id: question.id,
      question: data.question,
      answer: data.answer,
      found: data.found,
      isVerified: data.isVerified,
      evidence: data.evidence,
      createdAt: question.createdAt,
    };
  });
}

export async function listConversation(
  userId: string,
  documentId: string,
  limit = 50,
): Promise<ConversationItem[]> {
  const rows = await db
    .select({
      id: questions.id,
      question: questions.text,
      answer: answers.text,
      found: answers.found,
      isVerified: answers.isVerified,
      evidence: answers.evidence,
      createdAt: questions.createdAt,
    })
    .from(questions)
    .innerJoin(answers, eq(answers.questionId, questions.id))
    .where(and(eq(questions.documentId, documentId), eq(questions.userId, userId)))
    .orderBy(desc(questions.createdAt))
    .limit(limit);

  return rows.reverse();
}