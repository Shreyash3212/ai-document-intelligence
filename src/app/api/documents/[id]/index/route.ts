import { after } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { isTrustedOrigin } from "@/lib/security";
import { prepareIndexing } from "@/services/indexing/index-document";
import { enforceRateLimit } from "@/services/rate-limit";
import { RATE_LIMITS } from "@/services/rate-limit/policies";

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
    return jsonError("You need to log in.", 401);
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return jsonError("Invalid document id.", 400);
  }

  try {
    await enforceRateLimit(RATE_LIMITS.index, session.user.id);
    const run = await prepareIndexing(session.user.id, id);
    after(run);

    return Response.json({ index: { status: "indexing" } }, { status: 202 });
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.message, error.status);
    }

    console.error("Unexpected indexing error", error);
    return jsonError("Could not start preparing the document.", 500);
  }
}