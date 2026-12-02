import { after } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { isTrustedOrigin } from "@/lib/security";
import { processDocument } from "@/services/documents/process";
import { prepareIndexing } from "@/services/indexing/index-document";
import { env } from "@/config/env";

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
    return jsonError("You need to log in to process documents.", 401);
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return jsonError("Invalid document id.", 400);
  }

  try {
    const document = await processDocument(session.user.id, id);

    if (env.QA_MODE === "rag") {
      try {
        const runIndexing = await prepareIndexing(session.user.id, id);
        after(runIndexing);
      } catch (indexError) {
        console.error("Could not start indexing", indexError);
      }
    }

    return Response.json({ document });
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.message, error.status);
    }

    console.error("Unexpected processing error", error);
    return jsonError("Processing failed. Please try again.", 500);
  }
}