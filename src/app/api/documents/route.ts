import { NextResponse } from "next/server";
import { isTrustedOrigin } from "@/lib/security";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { uploadDocument } from "@/services/documents/upload";
import { MAX_UPLOAD_BYTES } from "@/services/documents/validation";
import { enforceRateLimit } from "@/services/rate-limit";
import { RATE_LIMITS } from "@/services/rate-limit/policies";

const MULTIPART_OVERHEAD_BYTES = 1024 * 1024;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return errorResponse("Forbidden.", 403);
  }

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return errorResponse("You need to log in to upload documents.", 401);
  }

  try {
    await enforceRateLimit(RATE_LIMITS.upload, session.user.id);
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(error.message, error.status);
    }
    throw error;
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) {
    return errorResponse("This file is too large. The maximum size is 10 MB.", 413);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse("Invalid upload request.", 400);
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return errorResponse("No file was uploaded.", 400);
  }

  try {
    const document = await uploadDocument(session.user.id, file);
    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(error.message, error.status);
    }

    console.error("Document upload failed", error);
    return errorResponse("Upload failed. Please try again.", 500);
  }
}