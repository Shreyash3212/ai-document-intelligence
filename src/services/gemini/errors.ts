import { AppError } from "@/lib/errors";

export type AiErrorCode =
  | "rate_limited"
  | "unavailable"
  | "timeout"
  | "misconfigured"
  | "bad_request"
  | "input_too_large"
  | "invalid_output"
  | "unknown";

const USER_MESSAGES: Record<AiErrorCode, string> = {
  rate_limited: "The AI service is busy right now. Please try again in a few minutes.",
  unavailable: "The AI service is temporarily unavailable. Please try again shortly.",
  timeout: "The AI service took too long to respond. Please try again.",
  misconfigured: "The AI service isn't set up correctly. Please contact support.",
  bad_request: "The AI service couldn't process this document.",
  input_too_large: "This document is too large to analyze in one pass.",
  invalid_output: "The AI service returned an unexpected response. Please try again.",
  unknown: "Something went wrong while analyzing this document.",
};

const HTTP_STATUS: Record<AiErrorCode, number> = {
  rate_limited: 503,
  unavailable: 503,
  timeout: 504,
  misconfigured: 500,
  bad_request: 502,
  input_too_large: 422,
  invalid_output: 502,
  unknown: 500,
};

const RETRYABLE_CODES: ReadonlySet<AiErrorCode> = new Set([
  "rate_limited",
  "unavailable",
  "timeout",
  "invalid_output",
]);

export class AiServiceError extends AppError {
  readonly code: AiErrorCode;
  readonly detail: string;
  readonly upstreamStatus: number | undefined;
  readonly retryable: boolean;

  constructor(
    code: AiErrorCode,
    detail: string,
    options?: { upstreamStatus?: number; cause?: unknown },
  ) {
    super(USER_MESSAGES[code], HTTP_STATUS[code]);
    this.name = "AiServiceError";
    this.code = code;
    this.detail = detail;
    this.upstreamStatus = options?.upstreamStatus;
    this.retryable = RETRYABLE_CODES.has(code);

    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}

function readStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const { status } = error as { status: unknown };
    if (typeof status === "number") return status;
  }
  return undefined;
}

export function toAiServiceError(error: unknown): AiServiceError {
  if (error instanceof AiServiceError) return error;

  const status = readStatus(error);
  const detail = error instanceof Error ? error.message : "Unknown error";

  let code: AiErrorCode;
  if (status === 429) code = "rate_limited";
  else if (status === 408) code = "timeout";
  else if (status !== undefined && status >= 500) code = "unavailable";
  else if (status === 401 || status === 403 || status === 404) code = "misconfigured";
  else if (status === 400 || status === 422) code = "bad_request";
  else if (status === undefined && error instanceof TypeError) code = "unavailable";
  else code = "unknown";

  return new AiServiceError(code, detail, { upstreamStatus: status, cause: error });
}