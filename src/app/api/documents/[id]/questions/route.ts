import { z } from "zod";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { isTrustedOrigin } from "@/lib/security";
import { MAX_QUESTION_CHARS } from "@/services/qa/limits";
import { askQuestion } from "@/services/qa/ask";

const bodySchema = z.object({
  question: z.string().trim().min(3).max(MAX_QUESTION_CHARS),
});

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return jsonError("Forbidden.", 403);
  }

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return jsonError("You need to log in to ask questions.", 401);
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return jsonError("Invalid document id.", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid request.", 400);
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      `Enter a question between 3 and ${MAX_QUESTION_CHARS} characters.`,
      400,
    );
  }

  try {
    const result = await askQuestion(session.user.id, id, parsed.data.question);
    return Response.json({ result }, { status: 201 });
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.message, error.status);
    }

    console.error("Unexpected question error", error);
    return jsonError("Something went wrong. Please try again.", 500);
  }
}