import { QUESTIONS_PER_HOUR } from "@/services/qa/limits";
import type { RateLimitPolicy } from "./index";

export const RATE_LIMITS = {
  questionBurst: {
    name: "question-minute",
    limit: 10,
    windowSeconds: 60,
    message: "You're asking questions too quickly.",
  },
  questionHour: {
    name: "question-hour",
    limit: QUESTIONS_PER_HOUR,
    windowSeconds: 3600,
    message: `You've reached the limit of ${QUESTIONS_PER_HOUR} questions per hour.`,
  },
  analyze: {
    name: "analyze-hour",
    limit: 10,
    windowSeconds: 3600,
    message: "You've reached the limit of 10 analyses per hour.",
  },
  index: {
    name: "index-hour",
    limit: 20,
    windowSeconds: 3600,
    message: "You've reached the limit of 20 document preparations per hour.",
  },
  upload: {
    name: "upload-hour",
    limit: 30,
    windowSeconds: 3600,
    message: "You've reached the limit of 30 uploads per hour.",
  },
  authAttempt: {
    name: "auth-ip",
    limit: 10,
    windowSeconds: 600,
    message: "Too many attempts.",
  },
} satisfies Record<string, RateLimitPolicy>;