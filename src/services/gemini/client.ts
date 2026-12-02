import "server-only";
import { GoogleGenAI } from "@google/genai";
import { env } from "@/config/env";

let client: GoogleGenAI | undefined;

export function getGeminiClient(): GoogleGenAI {
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return client;
}